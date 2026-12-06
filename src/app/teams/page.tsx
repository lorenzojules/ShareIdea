import Link from "next/link";
import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { getDictionary } from "@/lib/i18n";
import { btnPrimary, card, chip, chipAccent } from "@/components/ui";

export const metadata: Metadata = { title: "Teams" };

export default async function TeamsPage() {
  const { supabase, userId } = await requireUser();
  const { t } = await getDictionary();
  const { data: memberships, error } = await supabase
    .from("team_members")
    .select("role, team:teams(id, name, projects(id, state, tasks(status)), team_members(user_id))")
    .eq("user_id", userId);
  if (error) throw error;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">{t.teams.title}</h1>
      {memberships.length === 0 ? (
        <div className={`${card} text-center`}>
          <p className="text-slate-600">{t.teams.empty}</p>
          <Link href="/ideas" className={`${btnPrimary} mt-4`}>{t.nav.ideas}</Link>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {memberships.map(({ role, team }) => {
            if (!team) return null;
            const project = team.projects;
            const tasks = project?.tasks ?? [];
            const done = tasks.filter((x) => x.status === "completed").length;
            const pct = tasks.length ? Math.round((done / tasks.length) * 100) : 0;
            return (
              <Link key={team.id} href={`/teams/${team.id}`} className={`${card} transition hover:border-indigo-300`}>
                <div className="flex gap-1.5">
                  {project && <span className={chipAccent}>{t.projectState[project.state]}</span>}
                  <span className={chip}>{role === "manager" ? t.teams.manager : t.teams.member}</span>
                </div>
                <h2 className="mt-3 font-semibold">{team.name}</h2>
                <p className="mt-1 text-xs text-slate-500">{team.team_members.length} {t.teams.members.toLowerCase()} · {done}/{tasks.length}</p>
                <div className="mt-3 h-1.5 rounded-full bg-slate-100" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
                  <div className="h-1.5 rounded-full bg-indigo-600" style={{ width: `${pct}%` }} />
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
