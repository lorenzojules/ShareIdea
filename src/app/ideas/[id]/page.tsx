import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getDictionary } from "@/lib/i18n";
import { getUserId } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatDate, relativeTime } from "@/lib/format";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { Avatar } from "@/components/avatar";
import { ReportButton } from "@/components/report-button";
import { btnGhost, btnPrimary, btnSecondary, card, chip, chipAccent, input, label } from "@/components/ui";
import { archiveIdea, decideRequest, dismissSuggestion, renewIdea, requestCollaboration, withdrawRequest } from "../actions";

export const metadata: Metadata = { title: "Idea" };

export default async function IdeaPage({ params }: PageProps<"/ideas/[id]">) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { locale, t } = await getDictionary();
  const supabase = await createClient();
  const userId = await getUserId();

  const { data: idea } = await supabase
    .from("ideas")
    .select("*, author:profiles!ideas_author_id_fkey(id, display_name, handle, headline), idea_roles(id, title, filled), idea_skills(skills(name_en, name_es))")
    .eq("id", id)
    .maybeSingle();
  if (!idea) notFound();

  const isAuthor = userId === idea.author_id;
  const featured = !idea.archived_at && new Date(idea.featured_until) > new Date();
  const skillName = (s: { name_en: string; name_es: string } | null) => (s ? (locale === "es" ? s.name_es : s.name_en) : "");

  const [requests, myRequest, team, suggestions] = await Promise.all([
    isAuthor
      ? supabase.from("collaboration_requests")
          .select("id, message, status, created_at, expires_at, role:idea_roles(title), requester:profiles!collaboration_requests_requester_id_fkey(display_name, handle, headline)")
          .eq("idea_id", id).order("created_at", { ascending: false })
      : Promise.resolve({ data: null }),
    userId && !isAuthor
      ? supabase.from("collaboration_requests").select("id, status").eq("idea_id", id).eq("requester_id", userId).order("created_at", { ascending: false }).limit(1).maybeSingle()
      : Promise.resolve({ data: null }),
    userId ? supabase.from("teams").select("id").eq("idea_id", id).maybeSingle() : Promise.resolve({ data: null }),
    isAuthor ? supabase.rpc("suggest_collaborators", { p_idea: id, p_limit: 6 }) : Promise.resolve({ data: null }),
  ]);

  const openRoles = idea.idea_roles.filter((r) => !r.filled);

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
      <div className="space-y-6">
        <article className={card}>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className={chipAccent}>{t.categories[idea.category]}</span>
            <span className={chip}>{idea.language.toUpperCase()}</span>
            <span className={chip}>{featured ? `${t.ideas.featuredUntil} ${formatDate(idea.featured_until, locale)}` : t.ideas.archived}</span>
            {userId && !isAuthor && <span className="ml-auto"><ReportButton targetType="idea" targetId={idea.id} label={t.report.action} /></span>}
          </div>
          <h1 className="mt-3 text-2xl font-bold">{idea.title}</h1>
          <p className="mt-3 whitespace-pre-wrap leading-relaxed text-slate-700">{idea.description}</p>
          {idea.idea_skills.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-1.5">
              {idea.idea_skills.map((s, i) => <span key={i} className={chip}>{skillName(s.skills)}</span>)}
            </div>
          )}
          <div className="mt-5 flex items-center gap-3 border-t border-slate-100 pt-4">
            <Avatar name={idea.author?.display_name ?? "?"} />
            <div className="text-sm">
              <p className="font-medium">{idea.author?.handle ? <Link className="hover:underline" href={`/u/${idea.author.handle}`}>{idea.author.display_name}</Link> : idea.author?.display_name}</p>
              <p className="text-slate-500">{relativeTime(idea.created_at, locale)}</p>
            </div>
          </div>
        </article>

        {idea.idea_roles.length > 0 && (
          <section className={card}>
            <h2 className="font-semibold">{t.ideas.rolesNeeded}</h2>
            <ul className="mt-3 space-y-2">
              {idea.idea_roles.map((r) => (
                <li key={r.id} className="flex items-center justify-between text-sm">
                  <span className={r.filled ? "text-slate-400 line-through" : ""}>{r.title}</span>
                  {r.filled && <span className={chip}>{t.ideas.filled}</span>}
                </li>
              ))}
            </ul>
          </section>
        )}

        {isAuthor && (
          <section className={card}>
            <h2 className="font-semibold">{t.ideas.requests}</h2>
            {(requests.data ?? []).length === 0 && <p className="mt-2 text-sm text-slate-500">—</p>}
            <ul className="mt-3 divide-y divide-slate-100">
              {(requests.data ?? []).map((r) => (
                <li key={r.id} className="py-3">
                  <div className="flex items-start gap-3">
                    <Avatar name={r.requester?.display_name ?? "?"} size={32} />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium">
                        {r.requester?.display_name}
                        {r.role?.title && <span className="font-normal text-slate-500"> · {r.role.title}</span>}
                      </p>
                      <p className="mt-1 text-sm text-slate-700">{r.message}</p>
                      <p className="mt-1 text-xs text-slate-500">{relativeTime(r.created_at, locale)}</p>
                    </div>
                    {r.status === "pending" ? (
                      <div className="flex gap-2">
                        {(["accept", "decline"] as const).map((d) => (
                          <form key={d} action={decideRequest}>
                            <input type="hidden" name="requestId" value={r.id} />
                            <input type="hidden" name="ideaId" value={idea.id} />
                            <input type="hidden" name="decision" value={d} />
                            <button className={d === "accept" ? btnPrimary : btnSecondary}>{t.ideas[d]}</button>
                          </form>
                        ))}
                      </div>
                    ) : (
                      <span className={chip}>{r.status}</span>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>

      <aside className="space-y-6">
        {team.data && (
          <Link href={`/teams/${team.data.id}`} className={`${btnPrimary} w-full`}>{t.ideas.openTeam}</Link>
        )}

        {userId && !isAuthor && !team.data && !idea.archived_at && (
          <section className={card}>
            <h2 className="font-semibold">{t.ideas.requestTitle}</h2>
            {myRequest.data?.status === "pending" ? (
              <form action={withdrawRequest} className="mt-3 space-y-2">
                <p className="text-sm text-slate-600">{t.ideas.pendingSent}</p>
                <input type="hidden" name="requestId" value={myRequest.data.id} />
                <input type="hidden" name="ideaId" value={idea.id} />
                <button className={btnGhost}>{t.common.cancel}</button>
              </form>
            ) : (
              <ActionForm action={requestCollaboration} className="mt-3 space-y-3">
                <input type="hidden" name="ideaId" value={idea.id} />
                {openRoles.length > 0 && (
                  <div>
                    <label htmlFor="roleId" className={label}>{t.ideas.requestRole}</label>
                    <select id="roleId" name="roleId" className={input}>
                      <option value="">—</option>
                      {openRoles.map((r) => <option key={r.id} value={r.id}>{r.title}</option>)}
                    </select>
                  </div>
                )}
                <div>
                  <label htmlFor="message" className={label}>{t.ideas.requestMessage}</label>
                  <textarea id="message" name="message" required maxLength={500} rows={4} className={input} />
                </div>
                <SubmitButton>{t.ideas.send}</SubmitButton>
              </ActionForm>
            )}
          </section>
        )}

        {!userId && (
          <Link href={`/login?next=/ideas/${idea.id}`} className={`${btnPrimary} w-full`}>{t.ideas.requestTitle}</Link>
        )}

        {isAuthor && (
          <section className={`${card} space-y-3`}>
            {!idea.archived_at && (
              idea.renewal_count === 0 ? (
                <ActionForm action={renewIdea}>
                  <input type="hidden" name="ideaId" value={idea.id} />
                  <SubmitButton className={`${btnSecondary} w-full`}>{t.ideas.renew}</SubmitButton>
                </ActionForm>
              ) : (
                <p className="text-sm text-slate-500">{t.ideas.renewUsed}</p>
              )
            )}
            {!idea.archived_at && (
              <form action={archiveIdea}>
                <input type="hidden" name="ideaId" value={idea.id} />
                <button className={`${btnGhost} w-full`}>{t.ideas.archiveIdea}</button>
              </form>
            )}
          </section>
        )}

        {isAuthor && (
          <section className={card}>
            <h2 className="font-semibold">{t.ideas.suggestions}</h2>
            <p className="mt-1 text-xs text-slate-500">{t.ideas.suggestionsHint}</p>
            {(suggestions.data ?? []).length === 0 && <p className="mt-3 text-sm text-slate-500">{t.ideas.noSuggestions}</p>}
            <ul className="mt-3 space-y-3">
              {(suggestions.data ?? []).map((s) => (
                <li key={s.candidate_id} className="rounded-lg border border-slate-100 p-3">
                  <div className="flex items-center gap-2">
                    <Avatar name={s.display_name} size={28} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">
                        {s.handle ? <Link href={`/u/${s.handle}`} className="hover:underline">{s.display_name}</Link> : s.display_name}
                      </p>
                      {s.headline && <p className="truncate text-xs text-slate-500">{s.headline}</p>}
                    </div>
                    <form action={dismissSuggestion}>
                      <input type="hidden" name="ideaId" value={idea.id} />
                      <input type="hidden" name="candidateId" value={s.candidate_id} />
                      <button className={`${btnGhost} px-2 py-1 text-xs`} aria-label={`${t.ideas.dismiss} ${s.display_name}`}>✕</button>
                    </form>
                  </div>
                  <ul className="mt-2 space-y-0.5 text-xs text-slate-600">
                    {s.matched_skills.length > 0 && <li>✓ {s.matched_skills.join(", ")}</li>}
                    {s.shared_language && <li>✓ {idea.language.toUpperCase()}</li>}
                    {s.shared_interests > 0 && <li>✓ {s.shared_interests} {t.onboarding.interests.toLowerCase()}</li>}
                    <li>• {t.availability[s.availability]}{s.timezone ? ` · ${s.timezone}` : ""}</li>
                  </ul>
                </li>
              ))}
            </ul>
          </section>
        )}
      </aside>
    </div>
  );
}
