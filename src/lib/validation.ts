import { z } from "zod";

export function wordCount(text: string): number {
  const trimmed = text.trim();
  return trimmed === "" ? 0 : trimmed.split(/\s+/).length;
}

const uuid = z.uuid();
const optionalText = (max: number) =>
  z.string().trim().max(max).transform((v) => (v === "" ? null : v));
const optionalUrl = z
  .string()
  .trim()
  .max(300)
  .refine((v) => v === "" || /^https?:\/\/\S+$/.test(v), "Must be a valid http(s) URL")
  .transform((v) => (v === "" ? null : v));

export const categories = [
  "education", "science", "technology", "ai", "entrepreneurship",
  "art", "environment", "community_development", "humanitarian",
] as const;
export const availabilities = ["not_available", "few_hours_week", "part_time", "full_time"] as const;
export const taskStatuses = ["backlog", "todo", "in_progress", "review", "completed"] as const;
export const projectStates = ["proposed", "recruiting", "active", "paused", "completed", "archived"] as const;

export const signupSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email().max(254)),
  password: z.string().min(10).max(128),
  displayName: z.string().trim().min(1).max(80),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email().max(254)),
  password: z.string().min(1).max(128),
});

export const profileSchema = z.object({
  handle: z.string().trim().toLowerCase().regex(/^[a-z0-9_]{3,30}$/, "3–30 lowercase letters, numbers or _"),
  display_name: z.string().trim().min(1).max(80),
  headline: optionalText(140),
  bio: optionalText(1000),
  timezone: optionalText(64),
  availability: z.enum(availabilities),
  visibility: z.enum(["public", "members"]),
  discoverable: z.boolean(),
  portfolio_url: optionalUrl,
  locale: z.enum(["en", "es"]),
  skills: z.array(z.coerce.number().int().positive()).max(20),
  interests: z.array(z.coerce.number().int().positive()).max(20),
  languages: z.array(z.string().regex(/^[a-z]{2,3}$/)).max(10),
});

export const postSchema = z.object({
  body: z.string().trim().min(1).max(5000),
  kind: z.enum(["post", "question", "project_update"]),
  visibility: z.enum(["public", "members"]),
});

export const commentSchema = z.object({
  postId: uuid,
  body: z.string().trim().min(1).max(2000),
});

export const ideaSchema = z.object({
  title: z.string().trim().min(5).max(120),
  description: z
    .string()
    .trim()
    .min(1)
    .max(1200)
    .refine((v) => wordCount(v) <= 100, "Description must be 100 words or fewer"),
  category: z.enum(categories),
  language: z.enum(["en", "es"]),
  visibility: z.enum(["public", "members"]),
  roles: z.array(z.string().trim().min(2).max(80)).max(10),
  skills: z.array(z.coerce.number().int().positive()).max(15),
});

export const collaborationRequestSchema = z.object({
  ideaId: uuid,
  message: z.string().trim().min(1).max(500),
  roleId: z.union([uuid, z.literal("")]).transform((v) => (v === "" ? null : v)),
});

export const taskSchema = z.object({
  projectId: uuid,
  title: z.string().trim().min(2).max(200),
  assigneeId: z.union([uuid, z.literal("")]).transform((v) => (v === "" ? null : v)),
  milestoneId: z.union([uuid, z.literal("")]).transform((v) => (v === "" ? null : v)),
  dueDate: z
    .string()
    .regex(/^(\d{4}-\d{2}-\d{2})?$/)
    .transform((v) => (v === "" ? null : v)),
});

export const milestoneSchema = z.object({
  projectId: uuid,
  title: z.string().trim().min(2).max(120),
  dueDate: z
    .string()
    .regex(/^(\d{4}-\d{2}-\d{2})?$/)
    .transform((v) => (v === "" ? null : v)),
});

export const messageSchema = z.object({
  conversationId: uuid,
  body: z.string().trim().min(1).max(4000),
});

export const reportSchema = z.object({
  targetType: z.enum(["post", "comment", "idea", "idea_comment", "profile", "group", "message"]),
  targetId: uuid,
  reason: z.enum(["spam", "harassment", "hate", "misinformation", "inappropriate", "impersonation", "other"]),
  details: optionalText(1000),
});

/** Reads a FormData checkbox list or multi-select. */
export function getAll(form: FormData, key: string): string[] {
  return form.getAll(key).map(String).filter(Boolean);
}

/** Only allow same-site relative redirect targets to prevent open redirects. */
export function safeNext(next: unknown, fallback = "/feed"): string {
  if (typeof next !== "string") return fallback;
  if (!next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return fallback;
  return next;
}
