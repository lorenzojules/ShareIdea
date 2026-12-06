"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { dbError, zodError, type ActionState } from "@/lib/actions";
import { LOCALE_COOKIE } from "@/lib/i18n";
import { getAll, profileSchema } from "@/lib/validation";

/** Replaces a user's rows in a join table with exactly `ids`. */
async function syncSet(
  supabase: Awaited<ReturnType<typeof requireUser>>["supabase"],
  table: "user_skills" | "user_interests" | "user_languages",
  column: "skill_id" | "interest_id" | "language_code",
  userId: string,
  ids: (string | number)[],
) {
  const { data: existing, error } = await supabase.from(table).select(column).eq("user_id", userId);
  if (error) return error;
  const have = new Set((existing ?? []).map((r) => String((r as unknown as Record<string, unknown>)[column])));
  const want = new Set(ids.map(String));
  const toDelete = [...have].filter((x) => !want.has(x));
  const toInsert = [...want].filter((x) => !have.has(x));
  if (toDelete.length) {
    const { error: e } = await supabase.from(table).delete().eq("user_id", userId).in(column, toDelete);
    if (e) return e;
  }
  if (toInsert.length) {
    const rows = toInsert.map((v) => ({ user_id: userId, [column]: column === "language_code" ? v : Number(v) }));
    // Table-specific row shape is enforced by the database; the cast keeps this helper generic.
    const { error: e } = await supabase.from(table).insert(rows as never);
    if (e) return e;
  }
  return null;
}

export async function saveProfile(_prev: ActionState, form: FormData): Promise<ActionState> {
  const { supabase, userId } = await requireUser();
  const parsed = profileSchema.safeParse({
    handle: form.get("handle"),
    display_name: form.get("display_name"),
    headline: form.get("headline") ?? "",
    bio: form.get("bio") ?? "",
    timezone: form.get("timezone") ?? "",
    availability: form.get("availability"),
    visibility: form.get("visibility"),
    discoverable: form.get("discoverable") === "on",
    portfolio_url: form.get("portfolio_url") ?? "",
    locale: form.get("locale"),
    skills: getAll(form, "skills"),
    interests: getAll(form, "interests"),
    languages: getAll(form, "languages"),
  });
  if (!parsed.success) return { error: zodError(parsed.error) };
  const { skills, interests, languages, ...profile } = parsed.data;

  const { data: current } = await supabase.from("profiles").select("onboarded_at").eq("id", userId).single();
  const { error } = await supabase
    .from("profiles")
    .update({ ...profile, onboarded_at: current?.onboarded_at ?? new Date().toISOString() })
    .eq("id", userId);
  if (error) {
    if (error.code === "23505") return { error: "That username is taken." };
    return { error: dbError(error, "Could not save your profile.") };
  }

  for (const err of [
    await syncSet(supabase, "user_skills", "skill_id", userId, skills),
    await syncSet(supabase, "user_interests", "interest_id", userId, interests),
    await syncSet(supabase, "user_languages", "language_code", userId, languages),
  ]) {
    if (err) return { error: dbError(err, "Could not save your selections.") };
  }

  const legalName = String(form.get("legal_name") ?? "").trim();
  if (form.has("legal_name")) {
    const { error: e } = await supabase.from("profile_private").update({ legal_name: legalName || null }).eq("id", userId);
    if (e) return { error: dbError(e, "Could not save private details.") };
  }

  (await cookies()).set(LOCALE_COOKIE, profile.locale, { path: "/", maxAge: 31536000, sameSite: "lax" });
  revalidatePath("/", "layout");
  if (form.get("from") === "onboarding") redirect("/ideas");
  return { ok: "Saved." };
}

export async function requestDeletion(): Promise<void> {
  const { supabase, userId } = await requireUser();
  await supabase.from("account_deletion_requests").upsert({ user_id: userId });
  revalidatePath("/settings");
}

export async function cancelDeletion(): Promise<void> {
  const { supabase, userId } = await requireUser();
  await supabase.from("account_deletion_requests").delete().eq("user_id", userId);
  revalidatePath("/settings");
}
