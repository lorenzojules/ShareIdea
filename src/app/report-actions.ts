"use server";

import { requireUser } from "@/lib/auth";
import { dbError, zodError, type ActionState } from "@/lib/actions";
import { reportSchema } from "@/lib/validation";

export async function fileReport(_prev: ActionState, form: FormData): Promise<ActionState> {
  const { supabase, userId } = await requireUser();
  const parsed = reportSchema.safeParse({
    targetType: form.get("targetType"),
    targetId: form.get("targetId"),
    reason: form.get("reason"),
    details: form.get("details") ?? "",
  });
  if (!parsed.success) return { error: zodError(parsed.error) };
  const { error } = await supabase.from("reports").insert({
    reporter_id: userId,
    target_type: parsed.data.targetType,
    target_id: parsed.data.targetId,
    reason: parsed.data.reason,
    details: parsed.data.details,
  });
  if (error?.code === "23505") return { ok: "You've already reported this." };
  if (error) return { error: dbError(error, "Could not submit the report.") };
  return { ok: "Thanks — a moderator will review this." };
}
