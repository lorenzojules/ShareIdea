"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { dbError, zodError, type ActionState } from "@/lib/actions";
import { commentSchema, postSchema } from "@/lib/validation";

export async function createPost(_prev: ActionState, form: FormData): Promise<ActionState> {
  const { supabase, userId } = await requireUser();
  const parsed = postSchema.safeParse({
    body: form.get("body"),
    kind: form.get("kind") ?? "post",
    visibility: form.get("visibility") ?? "public",
  });
  if (!parsed.success) return { error: zodError(parsed.error) };
  const { error } = await supabase.from("posts").insert({ ...parsed.data, author_id: userId });
  if (error) return { error: dbError(error, "Could not publish your post.") };
  revalidatePath("/feed");
  return { ok: "Posted." };
}

export async function addComment(_prev: ActionState, form: FormData): Promise<ActionState> {
  const { supabase, userId } = await requireUser();
  const parsed = commentSchema.safeParse({ postId: form.get("postId"), body: form.get("body") });
  if (!parsed.success) return { error: zodError(parsed.error) };
  const { error } = await supabase
    .from("comments")
    .insert({ post_id: parsed.data.postId, body: parsed.data.body, author_id: userId });
  if (error) return { error: dbError(error, "Could not add your comment.") };
  revalidatePath("/feed");
  return { ok: " " };
}

export async function toggleReaction(form: FormData): Promise<void> {
  const { supabase, userId } = await requireUser();
  const postId = String(form.get("postId") ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(postId)) return;
  const { data } = await supabase.from("reactions").select("post_id").eq("post_id", postId).eq("user_id", userId).eq("kind", "like").maybeSingle();
  if (data) await supabase.from("reactions").delete().eq("post_id", postId).eq("user_id", userId).eq("kind", "like");
  else await supabase.from("reactions").insert({ post_id: postId, user_id: userId, kind: "like" });
  revalidatePath("/feed");
}
