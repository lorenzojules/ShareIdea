"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { dbError, zodError, type ActionState } from "@/lib/actions";
import { collaborationRequestSchema, getAll, ideaSchema } from "@/lib/validation";

const id = z.uuid();

export async function createIdea(_prev: ActionState, form: FormData): Promise<ActionState> {
  const { supabase, userId } = await requireUser();
  const parsed = ideaSchema.safeParse({
    title: form.get("title"),
    description: form.get("description"),
    category: form.get("category"),
    language: form.get("language"),
    visibility: form.get("visibility") ?? "public",
    roles: String(form.get("roles") ?? "").split("\n").map((r) => r.trim()).filter(Boolean),
    skills: getAll(form, "skills"),
  });
  if (!parsed.success) return { error: zodError(parsed.error) };
  const { roles, skills, ...idea } = parsed.data;

  const { data, error } = await supabase.from("ideas").insert({ ...idea, author_id: userId }).select("id").single();
  if (error) return { error: dbError(error, "Could not publish your idea.") };

  if (skills.length) {
    const { error: e } = await supabase.from("idea_skills").insert(skills.map((skill_id) => ({ idea_id: data.id, skill_id })));
    if (e) return { error: dbError(e, "Idea saved, but skills could not be attached.") };
  }
  if (roles.length) {
    const { error: e } = await supabase.from("idea_roles").insert(roles.map((title) => ({ idea_id: data.id, title })));
    if (e) return { error: dbError(e, "Idea saved, but roles could not be attached.") };
  }
  revalidatePath("/ideas");
  redirect(`/ideas/${data.id}`);
}

export async function requestCollaboration(_prev: ActionState, form: FormData): Promise<ActionState> {
  const { supabase } = await requireUser();
  const parsed = collaborationRequestSchema.safeParse({
    ideaId: form.get("ideaId"),
    message: form.get("message"),
    roleId: form.get("roleId") ?? "",
  });
  if (!parsed.success) return { error: zodError(parsed.error) };
  const { error } = await supabase.rpc("submit_collaboration_request", {
    p_idea: parsed.data.ideaId,
    p_message: parsed.data.message,
    ...(parsed.data.roleId ? { p_role: parsed.data.roleId } : {}),
  });
  if (error) return { error: dbError(error, "Could not send your request.") };
  revalidatePath(`/ideas/${parsed.data.ideaId}`);
  return { ok: "Request sent. The author has 7 days to respond." };
}

export async function decideRequest(form: FormData): Promise<void> {
  const { supabase } = await requireUser();
  const requestId = id.parse(form.get("requestId"));
  const ideaId = id.parse(form.get("ideaId"));
  const accept = form.get("decision") === "accept";
  const { error } = await supabase.rpc("decide_collaboration_request", { p_request: requestId, p_accept: accept });
  if (error) throw new Error(dbError(error, "Could not update the request."));
  revalidatePath(`/ideas/${ideaId}`);
}

export async function withdrawRequest(form: FormData): Promise<void> {
  const { supabase } = await requireUser();
  const requestId = id.parse(form.get("requestId"));
  const ideaId = id.parse(form.get("ideaId"));
  const { error } = await supabase.rpc("withdraw_collaboration_request", { p_request: requestId });
  if (error) throw new Error(dbError(error, "Could not withdraw the request."));
  revalidatePath(`/ideas/${ideaId}`);
}

export async function renewIdea(_prev: ActionState, form: FormData): Promise<ActionState> {
  const { supabase } = await requireUser();
  const ideaId = id.safeParse(form.get("ideaId"));
  if (!ideaId.success) return { error: "Invalid idea" };
  const { error } = await supabase.rpc("renew_idea", { p_idea: ideaId.data });
  if (error) return { error: dbError(error, "Could not renew the idea.") };
  revalidatePath(`/ideas/${ideaId.data}`);
  return { ok: "Featured for two more days." };
}

export async function archiveIdea(form: FormData): Promise<void> {
  const { supabase, userId } = await requireUser();
  const ideaId = id.parse(form.get("ideaId"));
  const { error } = await supabase.from("ideas").update({ archived_at: new Date().toISOString() }).eq("id", ideaId).eq("author_id", userId);
  if (error) throw new Error(dbError(error, "Could not archive the idea."));
  revalidatePath(`/ideas/${ideaId}`);
}

export async function dismissSuggestion(form: FormData): Promise<void> {
  const { supabase, userId } = await requireUser();
  const ideaId = id.parse(form.get("ideaId"));
  const candidateId = id.parse(form.get("candidateId"));
  const { error } = await supabase.from("match_dismissals").insert({ idea_id: ideaId, candidate_id: candidateId, dismissed_by: userId });
  if (error && error.code !== "23505") throw new Error(dbError(error, "Could not dismiss."));
  revalidatePath(`/ideas/${ideaId}`);
}
