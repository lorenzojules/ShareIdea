-- GCN: moderation, messaging, files, AI records, translations, verification,
-- donations (isolated schema), scheduled jobs, catalog seed data.

-- ---------------------------------------------------------------------------
-- Reports & moderation (humans decide; AI may only assist — PRD 6.2)
-- ---------------------------------------------------------------------------

create type public.report_target as enum ('post', 'comment', 'idea', 'idea_comment', 'profile', 'group', 'message');
create type public.report_status as enum ('open', 'reviewing', 'actioned', 'dismissed');
create type public.report_reason as enum ('spam', 'harassment', 'hate', 'misinformation', 'inappropriate', 'impersonation', 'other');

create table public.reports (
  id          uuid primary key default gen_random_uuid(),
  reporter_id uuid references public.profiles (id) on delete set null,
  target_type public.report_target not null,
  target_id   uuid not null,
  reason      public.report_reason not null,
  details     text check (char_length(details) <= 1000),
  status      public.report_status not null default 'open',
  priority    smallint not null default 0 check (priority between 0 and 3),
  created_at  timestamptz not null default now(),
  resolved_at timestamptz
);
alter table public.reports enable row level security;
create index reports_queue_idx on public.reports (status, priority desc, created_at);
create unique index reports_one_open_per_reporter on public.reports (reporter_id, target_type, target_id)
  where status in ('open', 'reviewing');

create policy "reporter sees own reports; moderators see all" on public.reports
  for select to authenticated using (reporter_id = (select auth.uid()) or public.is_moderator());
create policy "members file reports" on public.reports
  for insert to authenticated
  with check (reporter_id = (select auth.uid()) and status = 'open' and priority = 0);

create type public.moderation_action_kind as enum ('dismiss', 'hide', 'unhide', 'warn', 'suspend_temp', 'escalate');

create table public.moderation_actions (
  id           uuid primary key default gen_random_uuid(),
  report_id    uuid references public.reports (id) on delete set null,
  moderator_id uuid references public.profiles (id) on delete set null,
  action       public.moderation_action_kind not null,
  target_type  public.report_target not null,
  target_id    uuid not null,
  notes        text check (char_length(notes) <= 2000),
  created_at   timestamptz not null default now()
);
alter table public.moderation_actions enable row level security;
create policy "moderators read actions" on public.moderation_actions
  for select to authenticated using (public.is_moderator());

create or replace function public.moderate(
  p_target_type public.report_target,
  p_target_id uuid,
  p_action public.moderation_action_kind,
  p_report uuid default null,
  p_notes text default null
) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  action_id uuid;
  stamp timestamptz := case when p_action = 'hide' then now() else null end;
begin
  if not public.is_moderator() then
    raise exception 'moderator role required' using errcode = '42501';
  end if;

  if p_action in ('hide', 'unhide') then
    case p_target_type
      when 'post' then update public.posts set hidden_at = stamp where id = p_target_id;
      when 'comment' then update public.comments set hidden_at = stamp where id = p_target_id;
      when 'idea' then update public.ideas set hidden_at = stamp where id = p_target_id;
      when 'idea_comment' then update public.idea_comments set hidden_at = stamp where id = p_target_id;
      when 'message' then update public.messages set hidden_at = stamp where id = p_target_id;
      else raise exception 'hide is not supported for %', p_target_type using errcode = '22023';
    end case;
  end if;

  insert into public.moderation_actions (report_id, moderator_id, action, target_type, target_id, notes)
  values (p_report, (select auth.uid()), p_action, p_target_type, p_target_id, p_notes)
  returning id into action_id;

  if p_report is not null then
    update public.reports
       set status = case when p_action = 'dismiss' then 'dismissed'::public.report_status
                         when p_action = 'escalate' then 'reviewing'::public.report_status
                         else 'actioned'::public.report_status end,
           resolved_at = case when p_action = 'escalate' then null else now() end
     where id = p_report;
  end if;

  perform public.write_audit('moderation.' || p_action::text, p_target_type::text, p_target_id::text,
    jsonb_build_object('report_id', p_report, 'action_id', action_id));
  return action_id;
end;
$$;
revoke execute on function public.moderate(public.report_target, uuid, public.moderation_action_kind, uuid, text) from public, anon;
grant execute on function public.moderate(public.report_target, uuid, public.moderation_action_kind, uuid, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Messaging (MVP: DMs between connected members, team threads)
-- ---------------------------------------------------------------------------

create type public.conversation_kind as enum ('direct', 'team');

create table public.conversations (
  id         uuid primary key default gen_random_uuid(),
  kind       public.conversation_kind not null,
  team_id    uuid unique references public.teams (id) on delete cascade,
  created_at timestamptz not null default now(),
  check ((kind = 'team') = (team_id is not null))
);
alter table public.conversations enable row level security;

create table public.conversation_participants (
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  user_id         uuid not null references public.profiles (id) on delete cascade,
  last_read_at    timestamptz,
  primary key (conversation_id, user_id)
);
alter table public.conversation_participants enable row level security;
create index conversation_participants_user_idx on public.conversation_participants (user_id);

create table public.messages (
  id              uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  sender_id       uuid references public.profiles (id) on delete set null,
  body            text not null check (char_length(body) between 1 and 4000),
  hidden_at       timestamptz,
  created_at      timestamptz not null default now()
);
alter table public.messages enable row level security;
create index messages_conversation_idx on public.messages (conversation_id, created_at);

create or replace function public.is_conversation_participant(c uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.conversations cv
    where cv.id = c and (
      (cv.kind = 'direct' and exists (
        select 1 from public.conversation_participants cp
        where cp.conversation_id = c and cp.user_id = (select auth.uid())))
      or (cv.kind = 'team' and public.is_team_member(cv.team_id))
    )
  );
$$;

-- Moderators are deliberately NOT granted read access to private messages.
-- Reported messages are reviewed through a documented, audited process (PRD 5.9).
create policy "participants see conversation" on public.conversations
  for select to authenticated using (public.is_conversation_participant(id));
create policy "participants see participants" on public.conversation_participants
  for select to authenticated using (public.is_conversation_participant(conversation_id));
create policy "self updates read marker" on public.conversation_participants
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "participants read messages" on public.messages
  for select to authenticated
  using (public.is_conversation_participant(conversation_id) and (hidden_at is null or sender_id = (select auth.uid())));
create policy "participants send messages" on public.messages
  for insert to authenticated
  with check (sender_id = (select auth.uid()) and hidden_at is null and public.is_conversation_participant(conversation_id));

create or replace function public.start_direct_conversation(p_other uuid)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  c uuid;
begin
  if uid is null then raise exception 'authentication required' using errcode = '42501'; end if;
  if p_other = uid then raise exception 'cannot message yourself' using errcode = '22023'; end if;
  if not public.are_connected(uid, p_other) or public.is_blocked_between(uid, p_other) then
    raise exception 'you can only message your connections' using errcode = '42501';
  end if;
  select cp1.conversation_id into c
    from public.conversation_participants cp1
    join public.conversation_participants cp2 on cp2.conversation_id = cp1.conversation_id
    join public.conversations cv on cv.id = cp1.conversation_id and cv.kind = 'direct'
   where cp1.user_id = uid and cp2.user_id = p_other
   limit 1;
  if c is null then
    insert into public.conversations (kind) values ('direct') returning id into c;
    insert into public.conversation_participants (conversation_id, user_id) values (c, uid), (c, p_other);
  end if;
  return c;
end;
$$;
revoke execute on function public.start_direct_conversation(uuid) from public, anon;
grant execute on function public.start_direct_conversation(uuid) to authenticated;

-- Every team gets a discussion thread.
create or replace function public.teams_after_insert()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.conversations (kind, team_id) values ('team', new.id);
  return new;
end;
$$;
create trigger teams_after_insert after insert on public.teams
  for each row execute function public.teams_after_insert();

-- ---------------------------------------------------------------------------
-- Project files (metadata; bytes live in the private `project-files` bucket)
-- ---------------------------------------------------------------------------

create table public.project_files (
  id           uuid primary key default gen_random_uuid(),
  project_id   uuid not null references public.projects (id) on delete cascade,
  uploaded_by  uuid references public.profiles (id) on delete set null,
  storage_path text not null unique,
  file_name    text not null check (char_length(file_name) between 1 and 255),
  mime_type    text not null check (mime_type in (
                 'application/pdf', 'image/png', 'image/jpeg', 'image/webp', 'text/plain', 'text/csv',
                 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
                 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
                 'application/vnd.openxmlformats-officedocument.presentationml.presentation')),
  size_bytes   bigint not null check (size_bytes between 1 and 26214400),
  created_at   timestamptz not null default now()
);
alter table public.project_files enable row level security;
create index project_files_project_idx on public.project_files (project_id, created_at desc);

create policy "members see files" on public.project_files
  for select to authenticated using (public.is_team_member(public.project_team(project_id)));
create policy "members upload files" on public.project_files
  for insert to authenticated
  with check (
    uploaded_by = (select auth.uid())
    and public.is_team_member(public.project_team(project_id))
    and storage_path like project_id::text || '/%'
  );
create policy "uploader or manager deletes file" on public.project_files
  for delete to authenticated
  using (uploaded_by = (select auth.uid()) or public.is_team_manager(public.project_team(project_id)));

-- Storage bucket + policies (Supabase only; skipped where the storage schema is absent).
do $$
begin
  if exists (select 1 from information_schema.schemata where schema_name = 'storage') then
    insert into storage.buckets (id, name, public, file_size_limit)
    values ('project-files', 'project-files', false, 26214400)
    on conflict (id) do nothing;

    execute $p$
      create policy "team members read project files" on storage.objects
        for select to authenticated
        using (bucket_id = 'project-files'
               and public.is_team_member(public.project_team(((storage.foldername(name))[1])::uuid)))
    $p$;
    execute $p$
      create policy "team members upload project files" on storage.objects
        for insert to authenticated
        with check (bucket_id = 'project-files'
                    and public.is_team_member(public.project_team(((storage.foldername(name))[1])::uuid)))
    $p$;
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- Translations (original content is never modified — PRD 9)
-- ---------------------------------------------------------------------------

create table public.translations (
  id            uuid primary key default gen_random_uuid(),
  source_type   text not null check (source_type in ('post', 'comment', 'idea', 'idea_comment')),
  source_id     uuid not null,
  source_hash   text not null,          -- detects stale translations after edits
  target_locale public.app_locale not null,
  body          text not null,
  provider      text not null,
  created_at    timestamptz not null default now(),
  unique (source_type, source_id, target_locale, source_hash)
);
alter table public.translations enable row level security;

create or replace function public.can_view_source(p_type text, p_id uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select case p_type
    when 'post' then public.can_view_post(p_id)
    when 'comment' then exists (select 1 from public.comments c where c.id = p_id and public.can_view_post(c.post_id))
    when 'idea' then public.can_view_idea(p_id)
    when 'idea_comment' then exists (select 1 from public.idea_comments c where c.id = p_id and public.can_view_idea(c.idea_id))
    else false
  end;
$$;
create policy "translations follow source visibility" on public.translations
  for select to anon, authenticated using (public.can_view_source(source_type, source_id));
-- Inserts happen server-side with the service role only.

-- ---------------------------------------------------------------------------
-- Verification (store result + provider reference, never documents — PRD 9)
-- ---------------------------------------------------------------------------

create type public.verification_status as enum ('pending', 'verified', 'failed', 'revoked');

create table public.verification_records (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references public.profiles (id) on delete cascade,
  provider      text not null,
  provider_ref  text not null,
  status        public.verification_status not null default 'pending',
  verified_at   timestamptz,
  created_at    timestamptz not null default now(),
  unique (provider, provider_ref)
);
alter table public.verification_records enable row level security;
create policy "owner sees verification" on public.verification_records
  for select to authenticated using (user_id = (select auth.uid()));

create or replace function public.is_verified(u uuid)
returns boolean language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.verification_records where user_id = u and status = 'verified'); $$;

-- ---------------------------------------------------------------------------
-- AI records (provider-independent; inserted by the server AI service)
-- ---------------------------------------------------------------------------

create type public.ai_agent as enum ('community', 'teammatch', 'idea', 'research', 'project', 'translation', 'safety', 'support', 'impact');
create type public.ai_run_status as enum ('queued', 'running', 'awaiting_approval', 'succeeded', 'failed', 'rejected');

create table public.ai_agent_runs (
  id             uuid primary key default gen_random_uuid(),
  agent          public.ai_agent not null,
  requested_by   uuid references public.profiles (id) on delete set null,
  status         public.ai_run_status not null default 'queued',
  provider       text not null,
  model          text not null,
  input_ref      jsonb not null default '{}',   -- references, not raw private content
  output         jsonb,
  requires_approval boolean not null default false,
  approved_by    uuid references public.profiles (id) on delete set null,
  input_tokens   integer check (input_tokens >= 0),
  output_tokens  integer check (output_tokens >= 0),
  cost_usd_micros bigint check (cost_usd_micros >= 0),
  error          text,
  created_at     timestamptz not null default now(),
  finished_at    timestamptz
);
alter table public.ai_agent_runs enable row level security;
create index ai_agent_runs_user_idx on public.ai_agent_runs (requested_by, created_at desc);
create policy "requester sees own runs; admins see all" on public.ai_agent_runs
  for select to authenticated using (requested_by = (select auth.uid()) or public.has_platform_role('admin'));

create table public.ai_recommendations (
  id           uuid primary key default gen_random_uuid(),
  run_id       uuid references public.ai_agent_runs (id) on delete set null,
  recipient_id uuid not null references public.profiles (id) on delete cascade,
  kind         text not null check (kind in ('collaborator', 'idea', 'community', 'task')),
  subject_id   uuid not null,
  explanation  text not null check (char_length(explanation) <= 2000),
  score        numeric(5, 2),
  dismissed_at timestamptz,
  created_at   timestamptz not null default now()
);
alter table public.ai_recommendations enable row level security;
create index ai_recommendations_recipient_idx on public.ai_recommendations (recipient_id, created_at desc) where dismissed_at is null;
create policy "recipient sees recommendations" on public.ai_recommendations
  for select to authenticated using (recipient_id = (select auth.uid()));

create or replace function public.dismiss_recommendation(p_id uuid)
returns void language sql security definer set search_path = ''
as $$
  update public.ai_recommendations set dismissed_at = now()
   where id = p_id and recipient_id = (select auth.uid()) and dismissed_at is null;
$$;
revoke execute on function public.dismiss_recommendation(uuid) from public, anon;
grant execute on function public.dismiss_recommendation(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Donations: logically separated schema, never exposed through the Data API.
-- ---------------------------------------------------------------------------

create schema if not exists finance;
revoke all on schema finance from public;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'revoke all on schema finance from anon, authenticated';
  end if;
end;
$$;

create table finance.donations (
  id                 uuid primary key default gen_random_uuid(),
  donor_user_id      uuid references auth.users (id) on delete set null,
  provider           text not null,
  provider_payment_id text not null,
  amount_cents       bigint not null check (amount_cents > 0),
  currency           char(3) not null,
  recurring          boolean not null default false,
  status             text not null check (status in ('pending', 'succeeded', 'refunded', 'failed')),
  created_at         timestamptz not null default now(),
  unique (provider, provider_payment_id)
);
alter table finance.donations enable row level security;

-- ---------------------------------------------------------------------------
-- Account lifecycle
-- ---------------------------------------------------------------------------

create table public.account_deletion_requests (
  user_id      uuid primary key references auth.users (id) on delete cascade,
  requested_at timestamptz not null default now(),
  -- Grace period lets users cancel; a server job hard-deletes after it.
  scheduled_for timestamptz not null default (now() + interval '7 days')
);
alter table public.account_deletion_requests enable row level security;
create policy "owner sees deletion request" on public.account_deletion_requests
  for select to authenticated using (user_id = (select auth.uid()));
create policy "owner requests deletion" on public.account_deletion_requests
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "owner cancels deletion" on public.account_deletion_requests
  for delete to authenticated using (user_id = (select auth.uid()));

-- Machine-readable export of the caller's own data (PRD 5.1 / 9).
create or replace function public.export_my_data()
returns jsonb language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'exported_at', now(),
    'profile', (select to_jsonb(p) - 'id' from public.profiles p where p.id = (select auth.uid())),
    'private', (select to_jsonb(pp) - 'id' from public.profile_private pp where pp.id = (select auth.uid())),
    'skills', (select coalesce(jsonb_agg(s.slug), '[]') from public.user_skills us join public.skills s on s.id = us.skill_id where us.user_id = (select auth.uid())),
    'interests', (select coalesce(jsonb_agg(i.slug), '[]') from public.user_interests ui join public.interests i on i.id = ui.interest_id where ui.user_id = (select auth.uid())),
    'languages', (select coalesce(jsonb_agg(jsonb_build_object('code', language_code, 'proficiency', proficiency)), '[]') from public.user_languages where user_id = (select auth.uid())),
    'posts', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from public.posts x where x.author_id = (select auth.uid())),
    'comments', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from public.comments x where x.author_id = (select auth.uid())),
    'ideas', (select coalesce(jsonb_agg(to_jsonb(x) - 'search'), '[]') from public.ideas x where x.author_id = (select auth.uid())),
    'collaboration_requests', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from public.collaboration_requests x where x.requester_id = (select auth.uid())),
    'messages_sent', (select coalesce(jsonb_agg(jsonb_build_object('conversation_id', conversation_id, 'body', body, 'created_at', created_at)), '[]') from public.messages where sender_id = (select auth.uid()))
  );
$$;
revoke execute on function public.export_my_data() from public, anon;
grant execute on function public.export_my_data() to authenticated;

-- ---------------------------------------------------------------------------
-- Scheduled jobs (pg_cron when available, e.g. on Supabase)
-- ---------------------------------------------------------------------------

do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule('gcn-expire-collab-requests', '*/15 * * * *',
                          'select public.expire_collaboration_requests()');
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- Catalog seed data (required in every environment)
-- ---------------------------------------------------------------------------

insert into public.languages (code, name_en, name_es) values
  ('en', 'English', 'Inglés'), ('es', 'Spanish', 'Español'), ('fr', 'French', 'Francés'),
  ('pt', 'Portuguese', 'Portugués'), ('de', 'German', 'Alemán'), ('zh', 'Chinese', 'Chino'),
  ('ar', 'Arabic', 'Árabe'), ('hi', 'Hindi', 'Hindi'), ('sw', 'Swahili', 'Suajili'), ('ja', 'Japanese', 'Japonés')
on conflict do nothing;

insert into public.skills (slug, name_en, name_es) values
  ('software-engineering', 'Software engineering', 'Ingeniería de software'),
  ('frontend', 'Frontend development', 'Desarrollo frontend'),
  ('backend', 'Backend development', 'Desarrollo backend'),
  ('mobile', 'Mobile development', 'Desarrollo móvil'),
  ('data-science', 'Data science', 'Ciencia de datos'),
  ('machine-learning', 'Machine learning', 'Aprendizaje automático'),
  ('ux-design', 'UX design', 'Diseño UX'),
  ('graphic-design', 'Graphic design', 'Diseño gráfico'),
  ('product-management', 'Product management', 'Gestión de producto'),
  ('project-management', 'Project management', 'Gestión de proyectos'),
  ('research', 'Research', 'Investigación'),
  ('writing', 'Writing', 'Redacción'),
  ('translation', 'Translation', 'Traducción'),
  ('marketing', 'Marketing', 'Marketing'),
  ('fundraising', 'Fundraising', 'Recaudación de fondos'),
  ('grant-writing', 'Grant writing', 'Redacción de subvenciones'),
  ('teaching', 'Teaching', 'Enseñanza'),
  ('community-organizing', 'Community organizing', 'Organización comunitaria'),
  ('finance', 'Finance', 'Finanzas'),
  ('legal', 'Legal', 'Legal'),
  ('video-production', 'Video production', 'Producción de video'),
  ('public-health', 'Public health', 'Salud pública'),
  ('environmental-science', 'Environmental science', 'Ciencias ambientales'),
  ('hardware', 'Hardware & electronics', 'Hardware y electrónica')
on conflict do nothing;

insert into public.interests (slug, name_en, name_es) values
  ('education', 'Education', 'Educación'), ('science', 'Science', 'Ciencia'),
  ('technology', 'Technology', 'Tecnología'), ('ai', 'Artificial intelligence', 'Inteligencia artificial'),
  ('entrepreneurship', 'Entrepreneurship', 'Emprendimiento'), ('art', 'Art', 'Arte'),
  ('environment', 'Environment', 'Medio ambiente'), ('community-development', 'Community development', 'Desarrollo comunitario'),
  ('humanitarian', 'Humanitarian work', 'Trabajo humanitario'), ('health', 'Health', 'Salud'),
  ('open-source', 'Open source', 'Código abierto'), ('climate', 'Climate', 'Clima')
on conflict do nothing;
