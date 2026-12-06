import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getDictionary } from "@/lib/i18n";
import { getUserId } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Avatar } from "@/components/avatar";
import { ReportButton } from "@/components/report-button";
import { card, chip, chipAccent } from "@/components/ui";

export const metadata: Metadata = { title: "Profile" };

export default async function ProfilePage({ params }: PageProps<"/u/[handle]">) {
  const { handle } = await params;
  if (!/^[a-z0-9_]{3,30}$/.test(handle)) notFound();
  const { locale, t } = await getDictionary();
  const supabase = await createClient();
  // RLS hides members-only profiles from visitors; both cases render as 404.
  const { data: p } = await supabase
    .from("profiles")
    .select("id, display_name, headline, bio, availability, timezone, portfolio_url, user_skills(skills(name_en, name_es)), user_interests(interests(name_en, name_es)), user_languages(language_code)")
    .eq("handle", handle)
    .maybeSingle();
  if (!p) notFound();
  const viewer = await getUserId();
  const { data: ideas } = await supabase.from("ideas").select("id, title, category").eq("author_id", p.id).order("created_at", { ascending: false }).limit(6);
  const n = (x: { name_en: string; name_es: string } | null) => (x ? (locale === "es" ? x.name_es : x.name_en) : "");

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <section className={`${card} flex flex-wrap items-start gap-4`}>
        <Avatar name={p.display_name} size={64} />
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-bold">{p.display_name}</h1>
          {p.headline && <p className="text-slate-600">{p.headline}</p>}
          <p className="mt-1 text-sm text-slate-500">{t.availability[p.availability]}{p.timezone ? ` · ${p.timezone}` : ""}</p>
          {p.portfolio_url && <a href={p.portfolio_url} rel="nofollow noopener noreferrer" target="_blank" className="mt-1 inline-block text-sm text-indigo-700 hover:underline">{new URL(p.portfolio_url).hostname}</a>}
        </div>
        {viewer && viewer !== p.id && <ReportButton targetType="profile" targetId={p.id} label={t.report.action} />}
      </section>
      {p.bio && <section className={card}><p className="whitespace-pre-wrap text-sm leading-relaxed">{p.bio}</p></section>}
      <section className={`${card} space-y-3`}>
        <div className="flex flex-wrap gap-1.5">{p.user_skills.map((s, i) => <span key={i} className={chipAccent}>{n(s.skills)}</span>)}</div>
        <div className="flex flex-wrap gap-1.5">{p.user_interests.map((s, i) => <span key={i} className={chip}>{n(s.interests)}</span>)}</div>
        <div className="flex flex-wrap gap-1.5">{p.user_languages.map((l) => <span key={l.language_code} className={chip}>{l.language_code.toUpperCase()}</span>)}</div>
      </section>
      {ideas && ideas.length > 0 && (
        <section className={card}>
          <h2 className="font-semibold">{t.nav.ideas}</h2>
          <ul className="mt-2 space-y-1">
            {ideas.map((i) => <li key={i.id}><Link className="text-sm text-indigo-700 hover:underline" href={`/ideas/${i.id}`}>{i.title}</Link> <span className="text-xs text-slate-500">· {t.categories[i.category]}</span></li>)}
          </ul>
        </section>
      )}
    </div>
  );
}
