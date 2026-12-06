-- GCN collaboration core: IdeaHub, collaboration requests, teams, ProjectOS, TeamMatch.

-- ---------------------------------------------------------------------------
-- Ideas
-- ---------------------------------------------------------------------------

create table public.ideas (
  id             uuid primary key default gen_random_uuid(),
  author_id      uuid not null references public.profiles (id) on delete cascade,
  title          text not null check (char_length(title) between 5 and 120),
  description    text not null check (public.word_count(description) between 1 and 100
                                      and char_length(description) <= 1200),
  category       public.group_category not null,
  language       text not null default 'en' references public.languages (code),
  visibility     public.visibility not null default 'public',
  -- Lifecycle: featured for two days, renewable once, then searchable archive.
  featured_until timestamptz not null default (now() + interval '2 days'),
  renewal_count  smallint not null default 0 check (renewal_count between 0 and 1),
  archived_at    timestamptz,          -- explicit archive by author
  hidden_at      timestamptz,          -- moderation
  search         tsvector generated always as (
                   setweight(to_tsvector('simple', coalesce(title, '')), 'A') ||
                   setweight(to_tsvector('simple', coalesce(description, '')), 'B')
                 ) stored,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
alter table public.ideas enable row level security;
create trigger ideas_updated_at before update on public.ideas
  for each row execute function public.set_updated_at();
create index ideas_search_idx on public.ideas using gin (search);
create index ideas_featured_idx on public.ideas (featured_until desc) where archived_at is null and hidden_at is null;
create index ideas_author_idx on public.ideas (author_id, created_at desc);
create index ideas_category_lang_idx on public.ideas (category, language);

create or replace function public.can_view_idea(i uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.ideas x
    where x.id = i
      and (
        x.author_id = (select auth.uid())
        or public.is_moderator()
        or (
          x.hidden_at is null
          and not public.is_blocked_between(x.author_id, (select auth.uid()))
          and (x.visibility = 'public' or (select auth.uid()) is not null)
        )
      )
  );
$$;

create policy "ideas visible per audience" on public.ideas
  for select to anon, authenticated using (public.can_view_idea(id));
create policy "member publishes idea" on public.ideas
  for insert to authenticated
  with check (author_id = (select auth.uid()));
create policy "author edits idea" on public.ideas
  for update to authenticated
  using (author_id = (select auth.uid()))
  with check (author_id = (select auth.uid()));
-- No DELETE policy: ideas are never deleted through the API (PRD 5.6).

-- Lifecycle columns are server-controlled; authors can only archive.
create or replace function public.ideas_guard()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.featured_until := now() + interval '2 days';
    new.renewal_count := 0;
    new.archived_at := null;
    new.hidden_at := null;
    return new;
  end if;

  -- Server-side functions run as the table owner; only API roles are restricted.
  if current_user not in ('anon', 'authenticated') then
    return new;
  end if;
  if new.author_id <> old.author_id then
    raise exception 'idea author is immutable';
  end if;
  if new.featured_until is distinct from old.featured_until
     or new.renewal_count is distinct from old.renewal_count then
    raise exception 'use renew_idea() to change the featured period';
  end if;
  if new.hidden_at is distinct from old.hidden_at and not public.is_moderator() then
    raise exception 'only moderators may change hidden_at';
  end if;
  if old.archived_at is not null and new.archived_at is null then
    raise exception 'archived ideas cannot be unarchived';
  end if;
  return new;
end;
$$;
create trigger ideas_guard before insert or update on public.ideas
  for each row execute function public.ideas_guard();

create or replace function public.renew_idea(p_idea uuid)
returns timestamptz
language plpgsql security definer set search_path = ''
as $$
declare
  rec public.ideas;
  new_until timestamptz;
begin
  select * into rec from public.ideas where id = p_idea for update;
  if not found or rec.author_id <> (select auth.uid()) then
    raise exception 'idea not found' using errcode = 'P0002';
  end if;
  if rec.archived_at is not null then
    raise exception 'archived ideas cannot be renewed' using errcode = '22023';
  end if;
  if rec.renewal_count >= 1 then
    raise exception 'idea has already been renewed once' using errcode = '22023';
  end if;
  new_until := greatest(now(), rec.featured_until) + interval '2 days';
  update public.ideas set featured_until = new_until, renewal_count = renewal_count + 1 where id = p_idea;
  return new_until;
end;
$$;
revoke execute on function public.renew_idea(uuid) from public, anon;
grant execute on function public.renew_idea(uuid) to authenticated;

create table public.idea_roles (
  id         uuid primary key default gen_random_uuid(),
  idea_id    uuid not null references public.ideas (id) on delete cascade,
  title      text not null check (char_length(title) between 2 and 80),
  skill_id   bigint references public.skills (id) on delete set null,
  filled     boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.idea_roles enable row level security;
create index idea_roles_idea_idx on public.idea_roles (idea_id);

create table public.idea_skills (
  idea_id  uuid not null references public.ideas (id) on delete cascade,
  skill_id bigint not null references public.skills (id) on delete cascade,
  primary key (idea_id, skill_id)
);
alter table public.idea_skills enable row level security;
create index idea_skills_skill_idx on public.idea_skills (skill_id);

create or replace function public.is_idea_author(i uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.ideas where id = i and author_id = (select auth.uid()));
$$;

create policy "visible with idea" on public.idea_roles
  for select to anon, authenticated using (public.can_view_idea(idea_id));
create policy "author manages roles" on public.idea_roles
  for all to authenticated using (public.is_idea_author(idea_id)) with check (public.is_idea_author(idea_id));

create policy "visible with idea" on public.idea_skills
  for select to anon, authenticated using (public.can_view_idea(idea_id));
create policy "author manages skills" on public.idea_skills
  for all to authenticated using (public.is_idea_author(idea_id)) with check (public.is_idea_author(idea_id));

create table public.idea_follows (
  user_id    uuid not null references public.profiles (id) on delete cascade,
  idea_id    uuid not null references public.ideas (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, idea_id)
);
alter table public.idea_follows enable row level security;
create policy "owner manages idea follows" on public.idea_follows
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and public.can_view_idea(idea_id));

-- Idea discussion reuses comment semantics in a dedicated table so RLS stays simple.
create table public.idea_comments (
  id         uuid primary key default gen_random_uuid(),
  idea_id    uuid not null references public.ideas (id) on delete cascade,
  author_id  uuid not null references public.profiles (id) on delete cascade,
  body       text not null check (char_length(body) between 1 and 2000),
  hidden_at  timestamptz,
  created_at timestamptz not null default now()
);
alter table public.idea_comments enable row level security;
create index idea_comments_idea_idx on public.idea_comments (idea_id, created_at);
create policy "visible with idea" on public.idea_comments
  for select to anon, authenticated
  using (public.can_view_idea(idea_id) and (hidden_at is null or author_id = (select auth.uid()) or public.is_moderator()));
create policy "member comments" on public.idea_comments
  for insert to authenticated
  with check (author_id = (select auth.uid()) and hidden_at is null and public.can_view_idea(idea_id));
create policy "author or moderator deletes" on public.idea_comments
  for delete to authenticated using (author_id = (select auth.uid()) or public.is_moderator());

-- ---------------------------------------------------------------------------
-- Teams & projects (ProjectOS)
-- ---------------------------------------------------------------------------

create type public.team_role as enum ('manager', 'member');
create type public.project_state as enum ('proposed', 'recruiting', 'active', 'paused', 'completed', 'archived');
create type public.task_status as enum ('backlog', 'todo', 'in_progress', 'review', 'completed');

create table public.teams (
  id         uuid primary key default gen_random_uuid(),
  idea_id    uuid unique references public.ideas (id) on delete set null,
  name       text not null check (char_length(name) between 2 and 120),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
alter table public.teams enable row level security;

create table public.team_members (
  team_id    uuid not null references public.teams (id) on delete cascade,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  role       public.team_role not null default 'member',
  title      text check (char_length(title) <= 80),
  created_at timestamptz not null default now(),
  primary key (team_id, user_id)
);
alter table public.team_members enable row level security;
create index team_members_user_idx on public.team_members (user_id);

create or replace function public.is_team_member(t uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.team_members where team_id = t and user_id = (select auth.uid()));
$$;
create or replace function public.is_team_manager(t uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.team_members where team_id = t and user_id = (select auth.uid()) and role = 'manager');
$$;

create policy "members see team" on public.teams
  for select to authenticated using (public.is_team_member(id));
-- Teams are created by accept_collaboration_request() or create_team(); no direct inserts.
create policy "managers rename team" on public.teams
  for update to authenticated using (public.is_team_manager(id)) with check (public.is_team_manager(id));

create policy "members see roster" on public.team_members
  for select to authenticated using (public.is_team_member(team_id));
create policy "managers update roster" on public.team_members
  for update to authenticated using (public.is_team_manager(team_id)) with check (public.is_team_manager(team_id));
create policy "leave or manager removes" on public.team_members
  for delete to authenticated using (user_id = (select auth.uid()) or public.is_team_manager(team_id));

-- A team must always keep at least one manager.
create or replace function public.team_members_keep_manager()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  t uuid := coalesce(old.team_id, new.team_id);
begin
  if exists (select 1 from public.teams where id = t) and not exists (
    select 1 from public.team_members where team_id = t and role = 'manager'
  ) then
    -- Account deletion: hand the team to the longest-standing remaining member.
    if tg_op = 'DELETE' and not exists (select 1 from public.profiles where id = old.user_id) then
      update public.team_members set role = 'manager'
       where (team_id, user_id) = (
         select team_id, user_id from public.team_members where team_id = t order by created_at, user_id limit 1);
    else
      raise exception 'a team must keep at least one manager';
    end if;
  end if;
  return null;
end;
$$;
create constraint trigger team_members_keep_manager
  after update or delete on public.team_members
  deferrable initially deferred
  for each row execute function public.team_members_keep_manager();

create table public.projects (
  id          uuid primary key default gen_random_uuid(),
  team_id     uuid not null unique references public.teams (id) on delete cascade,
  title       text not null check (char_length(title) between 2 and 120),
  description text check (char_length(description) <= 4000),
  state       public.project_state not null default 'proposed',
  meeting_url text check (meeting_url is null or meeting_url ~ '^https://'),
  is_public   boolean not null default false,   -- listed in Global Impact directory
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
alter table public.projects enable row level security;
create trigger projects_updated_at before update on public.projects
  for each row execute function public.set_updated_at();

create or replace function public.project_team(p uuid)
returns uuid language sql stable security definer set search_path = ''
as $$ select team_id from public.projects where id = p; $$;

create policy "members or public directory" on public.projects
  for select to anon, authenticated using (is_public or public.is_team_member(team_id));
create policy "managers update project" on public.projects
  for update to authenticated using (public.is_team_manager(team_id)) with check (public.is_team_manager(team_id));

create table public.milestones (
  id           uuid primary key default gen_random_uuid(),
  project_id   uuid not null references public.projects (id) on delete cascade,
  title        text not null check (char_length(title) between 2 and 120),
  description  text check (char_length(description) <= 2000),
  due_date     date,
  completed_at timestamptz,
  position     integer not null default 0,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
alter table public.milestones enable row level security;
create trigger milestones_updated_at before update on public.milestones
  for each row execute function public.set_updated_at();
create index milestones_project_idx on public.milestones (project_id, position);

create policy "members see milestones" on public.milestones
  for select to authenticated using (public.is_team_member(public.project_team(project_id)));
create policy "managers manage milestones" on public.milestones
  for all to authenticated
  using (public.is_team_manager(public.project_team(project_id)))
  with check (public.is_team_manager(public.project_team(project_id)));

create table public.tasks (
  id           uuid primary key default gen_random_uuid(),
  project_id   uuid not null references public.projects (id) on delete cascade,
  milestone_id uuid references public.milestones (id) on delete set null,
  title        text not null check (char_length(title) between 2 and 200),
  description  text check (char_length(description) <= 4000),
  status       public.task_status not null default 'todo',
  assignee_id  uuid references public.profiles (id) on delete set null,
  due_date     date,
  position     integer not null default 0,
  created_by   uuid references public.profiles (id) on delete set null,
  completed_at timestamptz,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
alter table public.tasks enable row level security;
create trigger tasks_updated_at before update on public.tasks
  for each row execute function public.set_updated_at();
create index tasks_project_status_idx on public.tasks (project_id, status, position);
create index tasks_assignee_idx on public.tasks (assignee_id) where assignee_id is not null;

create policy "members see tasks" on public.tasks
  for select to authenticated using (public.is_team_member(public.project_team(project_id)));
create policy "managers create tasks" on public.tasks
  for insert to authenticated
  with check (created_by = (select auth.uid()) and public.is_team_manager(public.project_team(project_id)));
create policy "members update tasks" on public.tasks
  for update to authenticated
  using (public.is_team_member(public.project_team(project_id)))
  with check (public.is_team_member(public.project_team(project_id)));
create policy "managers delete tasks" on public.tasks
  for delete to authenticated using (public.is_team_manager(public.project_team(project_id)));

-- Non-managers may only move tasks assigned to them, and only change status.
-- Assignees must be team members. Milestones must belong to the same project.
-- Runs as the invoking role (not SECURITY DEFINER) so it can distinguish API
-- callers from server-side maintenance such as FK cascades on account deletion.
create or replace function public.tasks_guard()
returns trigger language plpgsql set search_path = ''
as $$
declare
  team uuid := public.project_team(new.project_id);
  is_api boolean := current_user in ('anon', 'authenticated');
begin
  if new.assignee_id is not null and not exists (
    select 1 from public.team_members where team_id = team and user_id = new.assignee_id
  ) then
    raise exception 'assignee must be a team member' using errcode = '23514';
  end if;
  if new.milestone_id is not null and not exists (
    select 1 from public.milestones where id = new.milestone_id and project_id = new.project_id
  ) then
    raise exception 'milestone belongs to another project' using errcode = '23514';
  end if;

  if tg_op = 'UPDATE' and is_api then
    if new.project_id <> old.project_id or new.created_by is distinct from old.created_by then
      raise exception 'task project and creator are immutable';
    end if;
    if not public.is_team_manager(team) then
      if old.assignee_id is distinct from (select auth.uid()) then
        raise exception 'only the assignee or a manager can update this task';
      end if;
      if (new.title, new.description, new.assignee_id, new.due_date, new.milestone_id)
         is distinct from (old.title, old.description, old.assignee_id, old.due_date, old.milestone_id) then
        raise exception 'members may only change task status';
      end if;
    end if;
  end if;

  if new.status = 'completed' and (tg_op = 'INSERT' or old.status <> 'completed') then
    new.completed_at := now();
  elsif new.status <> 'completed' then
    new.completed_at := null;
  end if;

  return new;
end;
$$;
create trigger tasks_guard before insert or update on public.tasks
  for each row execute function public.tasks_guard();

create or replace function public.tasks_notify_assignee()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if new.assignee_id is not null and (tg_op = 'INSERT' or new.assignee_id is distinct from old.assignee_id) then
    perform public.notify(new.assignee_id, 'task_assigned',
      jsonb_build_object('task_id', new.id, 'project_id', new.project_id, 'title', new.title));
  end if;
  return null;
end;
$$;
create trigger tasks_notify_assignee after insert or update of assignee_id on public.tasks
  for each row execute function public.tasks_notify_assignee();

create or replace function public.complete_milestone(p_milestone uuid)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  proj uuid;
begin
  select project_id into proj from public.milestones where id = p_milestone for update;
  if proj is null or not public.is_team_manager(public.project_team(proj)) then
    raise exception 'milestone not found' using errcode = 'P0002';
  end if;
  update public.milestones set completed_at = coalesce(completed_at, now()) where id = p_milestone;
  perform public.write_audit('milestone.completed', 'milestone', p_milestone::text, jsonb_build_object('project_id', proj));
end;
$$;
revoke execute on function public.complete_milestone(uuid) from public, anon;
grant execute on function public.complete_milestone(uuid) to authenticated;

-- Create a standalone team (not from an idea). Caller becomes manager.
create or replace function public.create_team(p_name text, p_project_title text default null)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  t uuid;
begin
  if uid is null then raise exception 'authentication required' using errcode = '42501'; end if;
  insert into public.teams (name, created_by) values (p_name, uid) returning id into t;
  insert into public.team_members (team_id, user_id, role) values (t, uid, 'manager');
  insert into public.projects (team_id, title, state) values (t, coalesce(p_project_title, p_name), 'active');
  return t;
end;
$$;
revoke execute on function public.create_team(text, text) from public, anon;
grant execute on function public.create_team(text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Collaboration requests
-- ---------------------------------------------------------------------------

create type public.request_status as enum ('pending', 'accepted', 'declined', 'expired', 'withdrawn');

create table public.collaboration_requests (
  id           uuid primary key default gen_random_uuid(),
  idea_id      uuid not null references public.ideas (id) on delete cascade,
  requester_id uuid not null references public.profiles (id) on delete cascade,
  role_id      uuid references public.idea_roles (id) on delete set null,
  message      text not null check (char_length(message) between 1 and 500),
  status       public.request_status not null default 'pending',
  expires_at   timestamptz not null default (now() + interval '7 days'),
  decided_at   timestamptz,
  created_at   timestamptz not null default now()
);
alter table public.collaboration_requests enable row level security;
create unique index collab_one_pending_uidx on public.collaboration_requests (idea_id, requester_id) where status = 'pending';
create index collab_idea_idx on public.collaboration_requests (idea_id, status);
create index collab_requester_idx on public.collaboration_requests (requester_id, status);
create index collab_expiry_idx on public.collaboration_requests (expires_at) where status = 'pending';

create policy "requester or author sees request" on public.collaboration_requests
  for select to authenticated
  using (requester_id = (select auth.uid()) or public.is_idea_author(idea_id));
-- All writes go through submit/decide/withdraw functions.

create or replace function public.submit_collaboration_request(p_idea uuid, p_message text, p_role uuid default null)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  idea public.ideas;
  pending_count integer;
  recent_count integer;
  rid uuid;
begin
  if uid is null then raise exception 'authentication required' using errcode = '42501'; end if;
  select * into idea from public.ideas where id = p_idea;
  if not found or not public.can_view_idea(p_idea) then
    raise exception 'idea not found' using errcode = 'P0002';
  end if;
  if idea.author_id = uid then raise exception 'you cannot request to join your own idea' using errcode = '22023'; end if;
  if idea.archived_at is not null or idea.hidden_at is not null then
    raise exception 'this idea is not accepting requests' using errcode = '22023';
  end if;
  if public.is_blocked_between(uid, idea.author_id) then raise exception 'idea not found' using errcode = 'P0002'; end if;
  if p_role is not null and not exists (select 1 from public.idea_roles where id = p_role and idea_id = p_idea) then
    raise exception 'role does not belong to this idea' using errcode = '22023';
  end if;
  if exists (select 1 from public.teams t join public.team_members m on m.team_id = t.id
             where t.idea_id = p_idea and m.user_id = uid) then
    raise exception 'you are already on this team' using errcode = '22023';
  end if;

  -- Rate limits (PRD 5.6): max 10 open requests, max 20 new requests per 24h.
  select count(*) into pending_count from public.collaboration_requests
   where requester_id = uid and status = 'pending' and expires_at > now();
  if pending_count >= 10 then
    raise exception 'too many pending requests; wait for responses first' using errcode = '53400';
  end if;
  select count(*) into recent_count from public.collaboration_requests
   where requester_id = uid and created_at > now() - interval '24 hours';
  if recent_count >= 20 then
    raise exception 'daily request limit reached' using errcode = '53400';
  end if;

  insert into public.collaboration_requests (idea_id, requester_id, role_id, message)
  values (p_idea, uid, p_role, btrim(p_message))
  returning id into rid;

  perform public.notify(idea.author_id, 'collaboration_requested',
    jsonb_build_object('request_id', rid, 'idea_id', p_idea, 'idea_title', idea.title));
  return rid;
exception
  when unique_violation then
    raise exception 'you already have a pending request for this idea' using errcode = '23505';
end;
$$;
revoke execute on function public.submit_collaboration_request(uuid, text, uuid) from public, anon;
grant execute on function public.submit_collaboration_request(uuid, text, uuid) to authenticated;

create or replace function public.decide_collaboration_request(p_request uuid, p_accept boolean)
returns uuid  -- team id when accepted, null when declined
language plpgsql security definer set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  req public.collaboration_requests;
  idea public.ideas;
  t uuid;
begin
  select * into req from public.collaboration_requests where id = p_request for update;
  if not found then raise exception 'request not found' using errcode = 'P0002'; end if;
  select * into idea from public.ideas where id = req.idea_id;
  if idea.author_id is distinct from uid then raise exception 'request not found' using errcode = 'P0002'; end if;
  if req.status <> 'pending' then raise exception 'request is no longer pending' using errcode = '22023'; end if;
  if req.expires_at <= now() then
    update public.collaboration_requests set status = 'expired', decided_at = now() where id = p_request;
    raise exception 'request has expired' using errcode = '22023';
  end if;

  if not p_accept then
    update public.collaboration_requests set status = 'declined', decided_at = now() where id = p_request;
    perform public.notify(req.requester_id, 'collaboration_declined',
      jsonb_build_object('request_id', p_request, 'idea_id', idea.id, 'idea_title', idea.title));
    return null;
  end if;

  select id into t from public.teams where idea_id = idea.id;
  if t is null then
    insert into public.teams (idea_id, name, created_by) values (idea.id, idea.title, uid) returning id into t;
    insert into public.team_members (team_id, user_id, role) values (t, uid, 'manager');
    insert into public.projects (team_id, title, description, state)
    values (t, idea.title, idea.description, 'recruiting');
  end if;

  insert into public.team_members (team_id, user_id, role, title)
  values (t, req.requester_id, 'member', (select title from public.idea_roles where id = req.role_id))
  on conflict (team_id, user_id) do nothing;

  if req.role_id is not null then
    update public.idea_roles set filled = true where id = req.role_id;
  end if;

  update public.collaboration_requests set status = 'accepted', decided_at = now() where id = p_request;
  perform public.notify(req.requester_id, 'collaboration_accepted',
    jsonb_build_object('request_id', p_request, 'idea_id', idea.id, 'idea_title', idea.title, 'team_id', t));
  perform public.write_audit('collaboration.accepted', 'collaboration_request', p_request::text,
    jsonb_build_object('team_id', t, 'member_id', req.requester_id));
  return t;
end;
$$;
revoke execute on function public.decide_collaboration_request(uuid, boolean) from public, anon;
grant execute on function public.decide_collaboration_request(uuid, boolean) to authenticated;

create or replace function public.withdraw_collaboration_request(p_request uuid)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  update public.collaboration_requests
     set status = 'withdrawn', decided_at = now()
   where id = p_request and requester_id = (select auth.uid()) and status = 'pending';
  if not found then raise exception 'request not found' using errcode = 'P0002'; end if;
end;
$$;
revoke execute on function public.withdraw_collaboration_request(uuid) from public, anon;
grant execute on function public.withdraw_collaboration_request(uuid) to authenticated;

-- Scheduled job: mark stale requests expired and notify requesters.
create or replace function public.expire_collaboration_requests()
returns integer language plpgsql security definer set search_path = ''
as $$
declare
  n integer;
begin
  with expired as (
    update public.collaboration_requests r
       set status = 'expired', decided_at = now()
     where r.status = 'pending' and r.expires_at <= now()
    returning r.id, r.requester_id, r.idea_id
  ), notified as (
    insert into public.notifications (user_id, type, payload)
    select e.requester_id, 'collaboration_expired',
           jsonb_build_object('request_id', e.id, 'idea_id', e.idea_id)
      from expired e
    returning 1
  )
  select count(*) into n from notified;
  return n;
end;
$$;
revoke execute on function public.expire_collaboration_requests() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- TeamMatch v0: explainable, rules-based collaborator suggestions.
-- Uses only skills, languages, interests, availability and time zone.
-- Never uses demographic attributes or popularity (PRD 5.5).
-- ---------------------------------------------------------------------------

create table public.match_dismissals (
  idea_id      uuid not null references public.ideas (id) on delete cascade,
  candidate_id uuid not null references public.profiles (id) on delete cascade,
  dismissed_by uuid not null references public.profiles (id) on delete cascade,
  created_at   timestamptz not null default now(),
  primary key (idea_id, candidate_id)
);
alter table public.match_dismissals enable row level security;
create policy "author manages dismissals" on public.match_dismissals
  for all to authenticated
  using (dismissed_by = (select auth.uid()))
  with check (dismissed_by = (select auth.uid()) and public.is_idea_author(idea_id));

create or replace function public.suggest_collaborators(p_idea uuid, p_limit integer default 10)
returns table (
  candidate_id     uuid,
  display_name     text,
  handle           text,
  headline         text,
  score            numeric,
  matched_skills   text[],
  shared_language  boolean,
  shared_interests integer,
  availability     public.availability,
  timezone         text
)
language plpgsql stable security definer set search_path = ''
as $$
declare
  idea public.ideas;
begin
  select * into idea from public.ideas where id = p_idea;
  if not found or idea.author_id <> (select auth.uid()) then
    raise exception 'idea not found' using errcode = 'P0002';
  end if;

  return query
  with needed as (
    select iskl.skill_id from public.idea_skills iskl where iskl.idea_id = p_idea
    union
    select ir.skill_id from public.idea_roles ir where ir.idea_id = p_idea and ir.skill_id is not null and not ir.filled
  ),
  author_interests as (
    select aui.interest_id from public.user_interests aui where aui.user_id = idea.author_id
  ),
  author_tz as (select pr.timezone as tz from public.profiles pr where pr.id = idea.author_id),
  cands as (
    select p.id, p.display_name, p.handle, p.headline, p.availability, p.timezone,
      array(
        select s.name_en from public.user_skills us join public.skills s on s.id = us.skill_id
        where us.user_id = p.id and us.skill_id in (select n.skill_id from needed n)
        order by s.name_en
      ) as skills,
      exists (select 1 from public.user_languages ul where ul.user_id = p.id and ul.language_code = idea.language) as lang,
      (select count(*)::int from public.user_interests ui where ui.user_id = p.id
         and ui.interest_id in (select ai.interest_id from author_interests ai)) as interests
    from public.profiles p
    where p.discoverable
      and p.onboarded_at is not null
      and p.id <> idea.author_id
      and p.availability <> 'not_available'
      and not public.is_blocked_between(p.id, idea.author_id)
      and not exists (select 1 from public.match_dismissals d where d.idea_id = p_idea and d.candidate_id = p.id)
      and not exists (select 1 from public.teams t join public.team_members m on m.team_id = t.id
                      where t.idea_id = p_idea and m.user_id = p.id)
  )
  select c.id, c.display_name, c.handle, c.headline,
         round((cardinality(c.skills) * 3
               + case when c.lang then 2 else 0 end
               + least(c.interests, 3)
               + case when c.timezone is not null and c.timezone = (select a.tz from author_tz a) then 1 else 0 end
               )::numeric, 1) as score,
         c.skills, c.lang, c.interests, c.availability, c.timezone
    from cands c
   where cardinality(c.skills) > 0 or c.interests > 0
   order by 5 desc, 1
   limit least(greatest(p_limit, 1), 50);
end;
$$;
revoke execute on function public.suggest_collaborators(uuid, integer) from public, anon;
grant execute on function public.suggest_collaborators(uuid, integer) to authenticated;
