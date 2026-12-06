import type { PostgrestError } from "@supabase/supabase-js";
import type { ZodError } from "zod";

export type ActionState = { ok?: string; error?: string } | null;

/** Maps database errors raised by our functions/constraints to safe user-facing text. */
export function dbError(error: PostgrestError | null | undefined, fallback: string): string {
  if (!error) return fallback;
  switch (error.code) {
    case "P0002":
    case "22023":
    case "53400":
    case "23505":
      // Raised deliberately by our SQL functions with user-safe messages.
      return error.message;
    case "23514":
      return error.message.includes("violates check constraint") ? fallback : error.message;
    case "42501":
      return "You don't have permission to do that.";
    default:
      console.error("[db]", error.code, error.message);
      return fallback;
  }
}

export function zodError(error: ZodError): string {
  const issue = error.issues[0];
  return issue ? `${issue.path.join(".") || "input"}: ${issue.message}` : "Invalid input";
}
