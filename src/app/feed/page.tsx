import Link from "next/link";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { getDictionary } from "@/lib/i18n";
import { relativeTime } from "@/lib/format";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { Avatar } from "@/components/avatar";
import { ReportButton } from "@/components/report-button";
import { btnGhost, card, chip, input } from "@/components/ui";
import { addComment, createPost, toggleReaction } from "./actions";

export const metadata: Metadata = { title: "Feed" };

export default async function FeedPage() {
  const { supabase, userId } = await requireUser();
  const { locale, t } = await getDictionary();

  const { data: me } = await supabase.from("profiles").select("onboarded_at").eq("id", userId).single();
  if (!me?.onboarded_at) redirect("/onboarding");

  const { data: posts, error } = await supabase
    .from("posts")
    .select(
      "id, body, kind, created_at, author:profiles!posts_author_id_fkey(id, display_name, handle, headline), comments(id, body, created_at, author:profiles!comments_author_id_fkey(display_name, handle)), reactions(user_id)",
    )
    .is("group_id", null)
    .order("created_at", { ascending: false })
    .order("created_at", { referencedTable: "comments", ascending: true })
    .limit(30);
  if (error) throw error;

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <h1 className="sr-only">{t.feed.title}</h1>
      <ActionForm action={createPost} resetOnSuccess className={`${card} space-y-3`}>
        <label htmlFor="body" className="sr-only">{t.feed.placeholder}</label>
        <textarea id="body" name="body" required maxLength={5000} rows={3} placeholder={t.feed.placeholder} className={input} />
        <div className="flex flex-wrap items-center gap-2">
          <select name="kind" aria-label="Post type" className={`${input} w-auto`}>
            {(["post", "question", "project_update"] as const).map((k) => <option key={k} value={k}>{t.feed.kind[k]}</option>)}
          </select>
          <select name="visibility" aria-label="Audience" className={`${input} w-auto`}>
            <option value="public">{t.visibility.public}</option>
            <option value="members">{t.visibility.members}</option>
          </select>
          <div className="ml-auto"><SubmitButton>{t.feed.post}</SubmitButton></div>
        </div>
      </ActionForm>

      {posts.length === 0 && <p className="text-center text-slate-500">{t.feed.empty}</p>}

      {posts.map((post) => {
        const liked = post.reactions.some((r) => r.user_id === userId);
        return (
          <article key={post.id} className={card}>
            <header className="flex items-start gap-3">
              <Avatar name={post.author?.display_name ?? "?"} />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold">
                  {post.author?.handle ? <Link href={`/u/${post.author.handle}`} className="hover:underline">{post.author.display_name}</Link> : post.author?.display_name}
                </p>
                <p className="text-xs text-slate-500">
                  {post.author?.headline ? `${post.author.headline} · ` : ""}{relativeTime(post.created_at, locale)}
                </p>
              </div>
              {post.kind !== "post" && <span className={chip}>{t.feed.kind[post.kind]}</span>}
              {post.author?.id !== userId && <ReportButton targetType="post" targetId={post.id} label={t.report.action} />}
            </header>
            <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-slate-800">{post.body}</p>
            <div className="mt-3 flex items-center gap-2 border-t border-slate-100 pt-2">
              <form action={toggleReaction}>
                <input type="hidden" name="postId" value={post.id} />
                <button className={`${btnGhost} px-2 py-1 text-xs ${liked ? "text-indigo-700" : ""}`} aria-pressed={liked}>
                  ▲ {post.reactions.length}
                </button>
              </form>
              <span className="text-xs text-slate-500">{post.comments.length} 💬</span>
            </div>
            {post.comments.length > 0 && (
              <ul className="mt-2 space-y-2">
                {post.comments.map((c) => (
                  <li key={c.id} className="rounded-lg bg-slate-50 px-3 py-2 text-sm">
                    <span className="font-medium">{c.author?.display_name}</span>{" "}
                    <span className="text-slate-700">{c.body}</span>
                  </li>
                ))}
              </ul>
            )}
            <ActionForm action={addComment} resetOnSuccess className="mt-3 flex gap-2">
              <input type="hidden" name="postId" value={post.id} />
              <label htmlFor={`c-${post.id}`} className="sr-only">{t.feed.reply}</label>
              <input id={`c-${post.id}`} name="body" required maxLength={2000} placeholder={t.feed.reply} className={input} />
              <SubmitButton className={`${btnGhost} border border-slate-300`}>{t.feed.comment}</SubmitButton>
            </ActionForm>
          </article>
        );
      })}
    </div>
  );
}
