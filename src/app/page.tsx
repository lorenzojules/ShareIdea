import Link from "next/link";
import { redirect } from "next/navigation";
import { getUserId } from "@/lib/auth";
import { getDictionary } from "@/lib/i18n";
import { createClient } from "@/lib/supabase/server";
import { btnPrimary, btnSecondary, card, chipAccent } from "@/components/ui";

export default async function Home() {
  if (await getUserId()) redirect("/feed");
  const { t } = await getDictionary();
  const supabase = await createClient();
  const { data: ideas } = await supabase
    .from("ideas")
    .select("id, title, description, category")
    .is("archived_at", null)
    .gt("featured_until", new Date().toISOString())
    .order("created_at", { ascending: false })
    .limit(3);

  return (
    <div className="space-y-16">
      <section className="grid gap-10 pt-6 lg:grid-cols-[1.2fr_1fr] lg:items-center">
        <div>
          <p className={chipAccent}>{t.landing.eyebrow}</p>
          <h1 className="mt-4 text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl">{t.landing.title}</h1>
          <p className="mt-4 max-w-xl text-lg text-slate-600">{t.landing.subtitle}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/signup" className={btnPrimary}>{t.landing.ctaPrimary}</Link>
            <Link href="/ideas" className={btnSecondary}>{t.landing.ctaSecondary}</Link>
          </div>
        </div>
        <ol className={`${card} grid grid-cols-2 gap-3`} aria-label="Collaboration journey">
          {t.landing.journey.map((step, i) => (
            <li key={step} className="flex items-center gap-3 rounded-lg bg-slate-50 p-3">
              <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-indigo-600 text-xs font-semibold text-white">{i + 1}</span>
              <span className="text-sm font-medium text-slate-800">{step}</span>
            </li>
          ))}
        </ol>
      </section>

      <section className="grid gap-4 sm:grid-cols-3">
        {t.landing.principles.map(([title, body]) => (
          <div key={title} className={card}>
            <h2 className="font-semibold text-slate-900">{title}</h2>
            <p className="mt-2 text-sm text-slate-600">{body}</p>
          </div>
        ))}
      </section>

      {ideas && ideas.length > 0 && (
        <section>
          <h2 className="text-xl font-semibold">{t.landing.recentIdeas}</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            {ideas.map((idea) => (
              <Link key={idea.id} href={`/ideas/${idea.id}`} className={`${card} transition hover:border-indigo-300`}>
                <span className={chipAccent}>{t.categories[idea.category]}</span>
                <h3 className="mt-3 font-semibold">{idea.title}</h3>
                <p className="mt-1 line-clamp-3 text-sm text-slate-600">{idea.description}</p>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
