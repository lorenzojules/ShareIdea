import Link from "next/link";
import type { Metadata } from "next";
import { getDictionary } from "@/lib/i18n";
import { getUserId } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { relativeTime } from "@/lib/format";
import { categories } from "@/lib/validation";
import { btnPrimary, btnSecondary, card, chip, chipAccent, input } from "@/components/ui";

export const metadata: Metadata = { title: "IdeaHub" };

export default async function IdeasPage({ searchParams }: PageProps<"/ideas">) {
  const { locale, t } = await getDictionary();
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.slice(0, 100) : "";
  const category = typeof sp.category === "string" && (categories as readonly string[]).includes(sp.category) ? (sp.category as (typeof categories)[number]) : null;
  const language = sp.language === "en" || sp.language === "es" ? sp.language : null;
  const tab = sp.tab === "archive" ? "archive" : "featured";
  const now = new Date().toISOString();

  const supabase = await createClient();
  let query = supabase
    .from("ideas")
    .select("id, title, description, category, language, created_at, featured_until, archived_at, author:profiles!ideas_author_id_fkey(display_name), idea_roles(id, filled)")
    .order("created_at", { ascending: false })
    .limit(40);
  if (tab === "featured") query = query.is("archived_at", null).gt("featured_until", now);
  else query = query.or(`archived_at.not.is.null,featured_until.lte."${now}"`);
  if (category) query = query.eq("category", category);
  if (language) query = query.eq("language", language);
  if (q) query = query.textSearch("search", q, { type: "websearch", config: "simple" });
  const { data: ideas, error } = await query;
  if (error) throw error;
  const signedIn = Boolean(await getUserId());

  const tabHref = (v: string) => {
    const p = new URLSearchParams();
    if (q) p.set("q", q);
    if (category) p.set("category", category);
    if (language) p.set("language", language);
    p.set("tab", v);
    return `/ideas?${p}`;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">{t.ideas.title}</h1>
          <p className="text-sm text-slate-600">{t.landing.subtitle}</p>
        </div>
        <Link href={signedIn ? "/ideas/new" : "/signup"} className={btnPrimary}>{t.ideas.new}</Link>
      </div>

      <form className="grid gap-2 sm:grid-cols-[1fr_auto_auto_auto]" role="search">
        <input type="hidden" name="tab" value={tab} />
        <label htmlFor="q" className="sr-only">{t.ideas.search}</label>
        <input id="q" name="q" defaultValue={q} placeholder={t.ideas.search} className={input} />
        <select name="category" defaultValue={category ?? ""} aria-label={t.ideas.formCategory} className={input}>
          <option value="">{t.ideas.allCategories}</option>
          {categories.map((c) => <option key={c} value={c}>{t.categories[c]}</option>)}
        </select>
        <select name="language" defaultValue={language ?? ""} aria-label={t.ideas.formLanguage} className={input}>
          <option value="">{t.ideas.allLanguages}</option>
          <option value="en">English</option>
          <option value="es">Español</option>
        </select>
        <button className={btnSecondary}>{t.ideas.search}</button>
      </form>

      <div role="tablist" className="flex gap-2 border-b border-slate-200">
        {(["featured", "archive"] as const).map((v) => (
          <Link key={v} role="tab" aria-selected={tab === v} href={tabHref(v)}
            className={`-mb-px border-b-2 px-3 py-2 text-sm font-medium ${tab === v ? "border-indigo-600 text-indigo-700" : "border-transparent text-slate-600 hover:text-slate-900"}`}>
            {t.ideas[v]}
          </Link>
        ))}
      </div>

      {ideas.length === 0 ? (
        <p className="py-10 text-center text-slate-500">{t.ideas.empty}</p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {ideas.map((idea) => {
            const open = idea.idea_roles.filter((r) => !r.filled).length;
            return (
              <Link key={idea.id} href={`/ideas/${idea.id}`} className={`${card} flex flex-col transition hover:border-indigo-300 hover:shadow`}>
                <div className="flex flex-wrap gap-1.5">
                  <span className={chipAccent}>{t.categories[idea.category]}</span>
                  <span className={chip}>{idea.language.toUpperCase()}</span>
                  {open > 0 && <span className={chip}>{open} {t.ideas.rolesNeeded.toLowerCase()}</span>}
                </div>
                <h2 className="mt-3 font-semibold text-slate-900">{idea.title}</h2>
                <p className="mt-1 line-clamp-3 flex-1 text-sm text-slate-600">{idea.description}</p>
                <p className="mt-3 text-xs text-slate-500">{t.common.by} {idea.author?.display_name} · {relativeTime(idea.created_at, locale)}</p>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
