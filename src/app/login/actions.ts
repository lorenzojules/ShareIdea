"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { env } from "@/lib/env";
import { loginSchema, safeNext, signupSchema } from "@/lib/validation";
import { zodError, type ActionState } from "@/lib/actions";
import { getLocale } from "@/lib/i18n";

export async function login(_prev: ActionState, form: FormData): Promise<ActionState> {
  const parsed = loginSchema.safeParse({ email: form.get("email"), password: form.get("password") });
  if (!parsed.success) return { error: zodError(parsed.error) };
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  // Generic message: don't reveal whether the email exists.
  if (error) return { error: "Invalid email or password, or email not yet confirmed." };
  redirect(safeNext(form.get("next")));
}

export async function signup(_prev: ActionState, form: FormData): Promise<ActionState> {
  const parsed = signupSchema.safeParse({
    email: form.get("email"),
    password: form.get("password"),
    displayName: form.get("displayName"),
  });
  if (!parsed.success) return { error: zodError(parsed.error) };
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      emailRedirectTo: `${env.siteUrl}/auth/confirm?next=/onboarding`,
      data: { display_name: parsed.data.displayName, locale: await getLocale() },
    },
  });
  if (error) {
    console.error("[auth.signup]", error.status, error.code);
    return { error: error.code === "weak_password" ? error.message : "Could not create the account. Please try again." };
  }
  if (data.session) redirect("/onboarding"); // email confirmation disabled (local dev)
  return { ok: "check-email" };
}
