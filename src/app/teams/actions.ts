"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { dbError, zodError, type ActionState } from "@/lib/actions";
import { messageSchema, milestoneSchema, projectStates, taskSchema, taskStatuses } from "@/lib/validation";

const id = z.uuid();

export async function createTask(_prev: ActionState, form: FormData): Promise<ActionState> {
  const { supabase, userId } = await requireUser();
  const parsed = taskSchema.safeParse({
    projectId: form.get("projectId"),
    title: form.get("title"),
    assigneeId: form.get("assigneeId") ?? "",
    milestoneId: form.get("milestoneId") ?? "",
    dueDate: form.get("dueDate") ?? "",
  });
  if (!parsed.success) return { error: zodError(parsed.error) };
  const { error } = await supabase.from("tasks").insert({
    project_id: parsed.data.projectId,
    title: parsed.data.title,
    assignee_id: parsed.data.assigneeId,
    milestone_id: parsed.data.milestoneId,
    due_date: parsed.data.dueDate,
    created_by: userId,
  });
  if (error) return { error: dbError(error, "Could not create the task.") };
  revalidatePath("/teams/[id]", "page");
  return { ok: " " };
}

export async function moveTask(form: FormData): Promise<void> {
  const { supabase } = await requireUser();
  const taskId = id.parse(form.get("taskId"));
  const status = z.enum(taskStatuses).parse(form.get("status"));
  const { error } = await supabase.from("tasks").update({ status }).eq("id", taskId);
  if (error) throw new Error(dbError(error, "Could not update the task."));
  revalidatePath("/teams/[id]", "page");
}

export async function createMilestone(_prev: ActionState, form: FormData): Promise<ActionState> {
  const { supabase } = await requireUser();
  const parsed = milestoneSchema.safeParse({ projectId: form.get("projectId"), title: form.get("title"), dueDate: form.get("dueDate") ?? "" });
  if (!parsed.success) return { error: zodError(parsed.error) };
  const { error } = await supabase.from("milestones").insert({ project_id: parsed.data.projectId, title: parsed.data.title, due_date: parsed.data.dueDate });
  if (error) return { error: dbError(error, "Only project managers can add milestones.") };
  revalidatePath("/teams/[id]", "page");
  return { ok: " " };
}

export async function completeMilestone(form: FormData): Promise<void> {
  const { supabase } = await requireUser();
  const { error } = await supabase.rpc("complete_milestone", { p_milestone: id.parse(form.get("milestoneId")) });
  if (error) throw new Error(dbError(error, "Could not complete the milestone."));
  revalidatePath("/teams/[id]", "page");
}

export async function setProjectState(form: FormData): Promise<void> {
  const { supabase } = await requireUser();
  const projectId = id.parse(form.get("projectId"));
  const state = z.enum(projectStates).parse(form.get("state"));
  const { error } = await supabase.from("projects").update({ state }).eq("id", projectId);
  if (error) throw new Error(dbError(error, "Could not update the project."));
  revalidatePath("/teams/[id]", "page");
}

export async function sendMessage(_prev: ActionState, form: FormData): Promise<ActionState> {
  const { supabase, userId } = await requireUser();
  const parsed = messageSchema.safeParse({ conversationId: form.get("conversationId"), body: form.get("body") });
  if (!parsed.success) return { error: zodError(parsed.error) };
  const { error } = await supabase.from("messages").insert({ conversation_id: parsed.data.conversationId, body: parsed.data.body, sender_id: userId });
  if (error) return { error: dbError(error, "Could not send the message.") };
  revalidatePath("/teams/[id]", "page");
  return { ok: " " };
}
