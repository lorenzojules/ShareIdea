import Link from "next/link";
import type { Metadata } from "next";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { getDictionary } from "@/lib/i18n";
import { relativeTime } from "@/lib/format";
import { btnSecondary, card } from "@/components/ui";
import type { Json } from "@/lib/supabase/database.types";

export const metadata: Metadata = { title: "Notifications" };

async function markAllRead() {
  "use server";
  const { supabase } = await requireUser();
  await supabase.rpc("mark_notifications_read", {});
  revalidatePath("/", "layout");
}

function str(payload: Json, key: string): string | null {
  if (payload && typeof payload === "object" && !Array.isArray(payload)) {
    const v = payload[key];
    return typeof v === "string" ? v : null;
  }
  return null;
}

function hrefFor(type: string, payload: Json): string {
  const ideaId = str(payload, "idea_id");
  const teamId = str(payload, "team_id");
  if (type === "collaboration_accepted" && teamId) return `/teams/${teamId}`;
  if (ideaId) return `/ideas/${ideaId}`;
  if (type === "task_assigned") return "/teams";
  return "/feed";
}

export default async function NotificationsPage() {
  const { supabase } = await requireUser();
  const { locale, t } = await getDictionary();
  const { data, error } = await supabase
    .from("notifications")
    .select("id, type, payload, read_at, created_at, actor:profiles!notifications_actor_id_fkey(display_name)")
    .order("created_at", { ascending: false })
    .limit(50);
  if (error) throw error;
  const types = t.notifications.types as Record<string, string>;

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">{t.notifications.title}</h1>
        {data.some((n) => !n.read_at) && <form action={markAllRead}><button className={btnSecondary}>{t.notifications.markRead}</button></form>}
      </div>
      {data.length === 0 ? (
        <p className={`${card} text-center text-slate-500`}>{t.notifications.empty}</p>
      ) : (
        <ul className={`${card} divide-y divide-slate-100 p-0`}>
          {data.map((n) => (
            <li key={n.id}>
              <Link href={hrefFor(n.type, n.payload)} className={`flex items-start gap-3 px-5 py-3 text-sm hover:bg-slate-50 ${n.read_at ? "" : "bg-indigo-50/50"}`}>
                {!n.read_at && <span aria-label="unread" className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-indigo-600" />}
                <span className="flex-1">
                  <span className="font-medium">{n.actor?.display_name ?? ""}</span> {types[n.type] ?? n.type}{" "}
                  <span className="font-medium">{str(n.payload, "idea_title") ?? str(n.payload, "title") ?? ""}</span>
                  <span className="block text-xs text-slate-500">{relativeTime(n.created_at, locale)}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
