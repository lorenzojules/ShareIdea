import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { getDictionary } from "@/lib/i18n";
import { formatDate, relativeTime } from "@/lib/format";
import { projectStates, taskStatuses } from "@/lib/validation";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { Avatar } from "@/components/avatar";
import { btnGhost, btnSecondary, card, chip, input } from "@/components/ui";
import { completeMilestone, createMilestone, createTask, moveTask, sendMessage, setProjectState } from "../actions";

export const metadata: Metadata = { title: "Team workspace" };

export default async function TeamPage({ params }: PageProps<"/teams/[id]">) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { supabase, userId } = await requireUser();
  const { locale, t } = await getDictionary();

  // RLS returns nothing for non-members, which we surface as 404 (no existence leak).
  const { data: team } = await supabase
    .from("teams")
    .select("id, name, idea_id, team_members(user_id, role, title, profile:profiles(display_name, handle)), projects(id, title, description, state)")
    .eq("id", id)
    .maybeSingle();
  if (!team) notFound();
  const project = team.projects;
  if (!project) notFound();

  const isManager = team.team_members.some((m) => m.user_id === userId && m.role === "manager");
  const [tasksRes, milestonesRes, convoRes] = await Promise.all([
    supabase.from("tasks").select("id, title, status, due_date, assignee_id, milestone_id").eq("project_id", project.id).order("position").order("created_at"),
    supabase.from("milestones").select("id, title, due_date, completed_at").eq("project_id", project.id).order("position").order("created_at"),
    supabase.from("conversations").select("id, messages(id, body, created_at, sender:profiles(display_name))").eq("team_id", team.id).order("created_at", { referencedTable: "messages", ascending: false }).limit(30, { referencedTable: "messages" }).maybeSingle(),
  ]);
  if (tasksRes.error) throw tasksRes.error;
  const tasks = tasksRes.data;
  const milestones = milestonesRes.data ?? [];
  const nameOf = (uid: string | null) => team.team_members.find((m) => m.user_id === uid)?.profile?.display_name ?? t.teams.unassigned;
  const done = tasks.filter((x) => x.status === "completed").length;

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">{team.name}</h1>
          {project.description && <p className="mt-1 max-w-2xl text-sm text-slate-600">{project.description}</p>}
          <p className="mt-2 text-xs text-slate-500">{done}/{tasks.length} · {t.taskStatus.completed.toLowerCase()}</p>
        </div>
        {isManager ? (
          <form action={setProjectState} className="flex items-center gap-2">
            <input type="hidden" name="projectId" value={project.id} />
            <label htmlFor="state" className="text-sm text-slate-600">{t.teams.state}</label>
            <select id="state" name="state" defaultValue={project.state} className={`${input} w-auto`}>
              {projectStates.map((s) => <option key={s} value={s}>{t.projectState[s]}</option>)}
            </select>
            <button className={btnSecondary}>{t.settings.save}</button>
          </form>
        ) : (
          <span className={chip}>{t.projectState[project.state]}</span>
        )}
      </header>

      <section aria-labelledby="board-h">
        <h2 id="board-h" className="mb-3 font-semibold">{t.teams.board}</h2>
        {isManager && (
          <ActionForm action={createTask} resetOnSuccess className={`${card} mb-4 grid gap-2 sm:grid-cols-[1fr_auto_auto_auto_auto]`}>
            <input type="hidden" name="projectId" value={project.id} />
            <input name="title" required minLength={2} maxLength={200} placeholder={t.teams.newTask} aria-label={t.teams.newTask} className={input} />
            <select name="assigneeId" aria-label={t.teams.assignee} className={input}>
              <option value="">{t.teams.unassigned}</option>
              {team.team_members.map((m) => <option key={m.user_id} value={m.user_id}>{m.profile?.display_name}</option>)}
            </select>
            <select name="milestoneId" aria-label={t.teams.milestones} className={input}>
              <option value="">—</option>
              {milestones.filter((m) => !m.completed_at).map((m) => <option key={m.id} value={m.id}>{m.title}</option>)}
            </select>
            <input type="date" name="dueDate" aria-label={t.teams.due} className={input} />
            <SubmitButton>{t.teams.newTask}</SubmitButton>
          </ActionForm>
        )}
        <div className="grid gap-3 overflow-x-auto pb-2 md:grid-cols-5">
          {taskStatuses.map((status) => {
            const col = tasks.filter((x) => x.status === status);
            return (
              <div key={status} className="min-w-52 rounded-xl bg-slate-100 p-3">
                <h3 className="mb-2 flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-slate-600">
                  {t.taskStatus[status]} <span className="font-normal">{col.length}</span>
                </h3>
                <ul className="space-y-2">
                  {col.map((task) => {
                    const canMove = isManager || task.assignee_id === userId;
                    return (
                      <li key={task.id} className="rounded-lg border border-slate-200 bg-white p-3 text-sm shadow-sm">
                        <p className="font-medium">{task.title}</p>
                        <p className="mt-1 text-xs text-slate-500">
                          {nameOf(task.assignee_id)}{task.due_date ? ` · ${formatDate(task.due_date, locale)}` : ""}
                        </p>
                        {canMove && (
                          <form action={moveTask} className="mt-2 flex gap-1">
                            <input type="hidden" name="taskId" value={task.id} />
                            <select name="status" defaultValue={task.status} aria-label={`Status: ${task.title}`} className="flex-1 rounded border border-slate-200 px-1 py-0.5 text-xs">
                              {taskStatuses.map((s) => <option key={s} value={s}>{t.taskStatus[s]}</option>)}
                            </select>
                            <button className="rounded border border-slate-200 px-2 text-xs hover:bg-slate-50">→</button>
                          </form>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-3">
        <section className={card} aria-labelledby="ms-h">
          <h2 id="ms-h" className="font-semibold">{t.teams.milestones}</h2>
          <ul className="mt-3 space-y-2">
            {milestones.map((m) => (
              <li key={m.id} className="flex items-center justify-between gap-2 text-sm">
                <span className={m.completed_at ? "text-slate-400 line-through" : ""}>
                  {m.title}{m.due_date ? <span className="text-xs text-slate-500"> · {formatDate(m.due_date, locale)}</span> : null}
                </span>
                {!m.completed_at && isManager && (
                  <form action={completeMilestone}>
                    <input type="hidden" name="milestoneId" value={m.id} />
                    <button className={`${btnGhost} px-2 py-1 text-xs`}>{t.teams.complete}</button>
                  </form>
                )}
                {m.completed_at && <span className={chip}>✓</span>}
              </li>
            ))}
          </ul>
          {isManager && (
            <ActionForm action={createMilestone} resetOnSuccess className="mt-3 space-y-2">
              <input type="hidden" name="projectId" value={project.id} />
              <input name="title" required minLength={2} maxLength={120} placeholder={t.teams.newMilestone} aria-label={t.teams.newMilestone} className={input} />
              <div className="flex gap-2">
                <input type="date" name="dueDate" aria-label={t.teams.due} className={input} />
                <SubmitButton className={btnSecondary}>+</SubmitButton>
              </div>
            </ActionForm>
          )}
        </section>

        <section className={card} aria-labelledby="mem-h">
          <h2 id="mem-h" className="font-semibold">{t.teams.members}</h2>
          <ul className="mt-3 space-y-3">
            {team.team_members.map((m) => (
              <li key={m.user_id} className="flex items-center gap-2 text-sm">
                <Avatar name={m.profile?.display_name ?? "?"} size={28} />
                <span className="flex-1">{m.profile?.display_name}{m.title ? <span className="text-slate-500"> · {m.title}</span> : null}</span>
                <span className={chip}>{m.role === "manager" ? t.teams.manager : t.teams.member}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className={`${card} flex flex-col`} aria-labelledby="thread-h">
          <h2 id="thread-h" className="font-semibold">{t.teams.thread}</h2>
          {convoRes.data && (
            <>
              <ul className="mt-3 flex max-h-72 flex-col-reverse gap-2 overflow-y-auto">
                {convoRes.data.messages.map((msg) => (
                  <li key={msg.id} className="rounded-lg bg-slate-50 px-3 py-2 text-sm">
                    <p className="text-xs text-slate-500">{msg.sender?.display_name} · {relativeTime(msg.created_at, locale)}</p>
                    <p className="whitespace-pre-wrap">{msg.body}</p>
                  </li>
                ))}
              </ul>
              <ActionForm action={sendMessage} resetOnSuccess className="mt-3 flex gap-2">
                <input type="hidden" name="conversationId" value={convoRes.data.id} />
                <input name="body" required maxLength={4000} aria-label={t.teams.thread} className={input} />
                <SubmitButton className={btnSecondary}>{t.teams.send}</SubmitButton>
              </ActionForm>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
