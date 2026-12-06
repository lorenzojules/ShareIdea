-- GCN core: identity, profiles, taxonomy, platform roles.
-- Conventions:
--   * Every table has RLS enabled; default is deny.
--   * SECURITY DEFINER functions always pin search_path = '' and fully qualify names.
--   * Privileged state transitions happen in functions, never via direct UPDATE grants.

create extension if not exists pg_trgm with schema extensions;

-- ---------------------------------------------------------------------------
-- Shared helpers
-- ---------------------------------------------------------------------------

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create or replace function public.word_count(t text)
returns integer
language sql
immutable
parallel safe
set search_path = ''
as $$
  select case
    when t is null or btrim(t) = '' then 0
    else coalesce(array_length(regexp_split_to_array(btrim(t), '\s+'), 1), 0)
  end;
$$;

-- ---------------------------------------------------------------------------
-- Platform roles (moderator / admin). Never writable through the API.
-- ---------------------------------------------------------------------------

create type public.platform_role as enum ('moderator', 'admin');

create table public.user_roles (
  user_id    uuid not null references auth.users (id) on delete cascade,
  role       public.platform_role not null,
  granted_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (user_id, role)
);
alter table public.user_roles enable row level security;

create or replace function public.has_platform_role(r public.platform_role)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.user_roles ur
    where ur.user_id = (select auth.uid()) and ur.role = r
  );
$$;

create or replace function public.is_moderator()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.user_roles ur
    where ur.user_id = (select auth.uid()) and ur.role in ('moderator', 'admin')
  );
$$;

create policy "users read own roles; admins read all"
  on public.user_roles for select to authenticated
  using (user_id = (select auth.uid()) or public.has_platform_role('admin'));

-- ---------------------------------------------------------------------------
-- Profiles
-- ---------------------------------------------------------------------------

create type public.visibility as enum ('public', 'members');
create type public.availability as enum ('not_available', 'few_hours_week', 'part_time', 'full_time');
create type public.app_locale as enum ('en', 'es');

create table public.profiles (
  id                uuid primary key references auth.users (id) on delete cascade,
  handle            text unique check (handle ~ '^[a-z0-9_]{3,30}$'),
  display_name      text not null check (char_length(display_name) between 1 and 80),
  avatar_url        text check (avatar_url is null or avatar_url ~ '^https://'),
  bio               text check (char_length(bio) <= 1000),
  headline          text check (char_length(headline) <= 140),
  experience        text check (char_length(experience) <= 2000),
  location          text check (char_length(location) <= 120),
  timezone          text check (char_length(timezone) <= 64),
  availability      public.availability not null default 'not_available',
  locale            public.app_locale not null default 'en',
  portfolio_url     text check (portfolio_url is null or portfolio_url ~ '^https?://'),
  professional_url  text check (professional_url is null or professional_url ~ '^https?://'),
  collaboration_preferences text[] not null default '{}'
                    check (cardinality(collaboration_preferences) <= 10),
  -- Who can view the profile at all.
  visibility        public.visibility not null default 'members',
  -- Whether the profile appears in search and TeamMatch suggestions.
  discoverable      boolean not null default true,
  show_location     boolean not null default false,
  onboarded_at      timestamptz,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);
alter table public.profiles enable row level security;
create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();
create index profiles_display_name_trgm on public.profiles
  using gin (display_name extensions.gin_trgm_ops);

-- Sensitive, owner-only fields live in a separate table so no SELECT policy on
-- profiles can ever leak them.
create table public.profile_private (
  id          uuid primary key references public.profiles (id) on delete cascade,
  legal_name  text check (char_length(legal_name) <= 160),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
alter table public.profile_private enable row level security;
create trigger profile_private_updated_at before update on public.profile_private
  for each row execute function public.set_updated_at();

create policy "owner reads private profile" on public.profile_private
  for select to authenticated using (id = (select auth.uid()));
create policy "owner updates private profile" on public.profile_private
  for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- Blocks: either direction hides content and prevents requests/messages.
create table public.user_blocks (
  blocker_id uuid not null references public.profiles (id) on delete cascade,
  blocked_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);
alter table public.user_blocks enable row level security;

create policy "blocker manages blocks" on public.user_blocks
  for all to authenticated
  using (blocker_id = (select auth.uid()))
  with check (blocker_id = (select auth.uid()));

create or replace function public.is_blocked_between(a uuid, b uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.user_blocks
    where (blocker_id = a and blocked_id = b) or (blocker_id = b and blocked_id = a)
  );
$$;

create or replace function public.can_view_profile(target uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = target
      and (
        p.id = (select auth.uid())
        or (
          not public.is_blocked_between(p.id, (select auth.uid()))
          and (p.visibility = 'public' or (select auth.uid()) is not null)
        )
      )
  );
$$;

create policy "profiles visible per owner setting" on public.profiles
  for select to anon, authenticated
  using (public.can_view_profile(id));

create policy "owner updates profile" on public.profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- Create profile rows when a user signs up.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  requested_locale text := new.raw_user_meta_data ->> 'locale';
begin
  insert into public.profiles (id, display_name, locale)
  values (
    new.id,
    coalesce(nullif(btrim(left(new.raw_user_meta_data ->> 'display_name', 80)), ''), split_part(new.email, '@', 1)),
    case when requested_locale in ('en', 'es') then requested_locale::public.app_locale else 'en' end
  );
  insert into public.profile_private (id) values (new.id);
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Taxonomy: skills, interests, languages (admin-curated catalogs)
-- ---------------------------------------------------------------------------

create table public.skills (
  id         bigint generated always as identity primary key,
  slug       text not null unique check (slug ~ '^[a-z0-9-]{2,50}$'),
  name_en    text not null,
  name_es    text not null,
  created_at timestamptz not null default now()
);
create table public.interests (
  id         bigint generated always as identity primary key,
  slug       text not null unique check (slug ~ '^[a-z0-9-]{2,50}$'),
  name_en    text not null,
  name_es    text not null,
  created_at timestamptz not null default now()
);
create table public.languages (
  code       text primary key check (code ~ '^[a-z]{2,3}$'),
  name_en    text not null,
  name_es    text not null
);
alter table public.skills enable row level security;
alter table public.interests enable row level security;
alter table public.languages enable row level security;
create policy "catalog readable" on public.skills for select to anon, authenticated using (true);
create policy "catalog readable" on public.interests for select to anon, authenticated using (true);
create policy "catalog readable" on public.languages for select to anon, authenticated using (true);

create type public.proficiency as enum ('basic', 'conversational', 'fluent', 'native');

create table public.user_skills (
  user_id    uuid not null references public.profiles (id) on delete cascade,
  skill_id   bigint not null references public.skills (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, skill_id)
);
create table public.user_interests (
  user_id     uuid not null references public.profiles (id) on delete cascade,
  interest_id bigint not null references public.interests (id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (user_id, interest_id)
);
create table public.user_languages (
  user_id       uuid not null references public.profiles (id) on delete cascade,
  language_code text not null references public.languages (code) on delete cascade,
  proficiency   public.proficiency not null default 'conversational',
  created_at    timestamptz not null default now(),
  primary key (user_id, language_code)
);
create index user_skills_skill_idx on public.user_skills (skill_id);
create index user_interests_interest_idx on public.user_interests (interest_id);
create index user_languages_lang_idx on public.user_languages (language_code);

alter table public.user_skills enable row level security;
alter table public.user_interests enable row level security;
alter table public.user_languages enable row level security;

create policy "visible with profile" on public.user_skills
  for select to anon, authenticated using (public.can_view_profile(user_id));
create policy "owner writes" on public.user_skills
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "owner deletes" on public.user_skills
  for delete to authenticated using (user_id = (select auth.uid()));

create policy "visible with profile" on public.user_interests
  for select to anon, authenticated using (public.can_view_profile(user_id));
create policy "owner writes" on public.user_interests
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "owner deletes" on public.user_interests
  for delete to authenticated using (user_id = (select auth.uid()));

create policy "visible with profile" on public.user_languages
  for select to anon, authenticated using (public.can_view_profile(user_id));
create policy "owner writes" on public.user_languages
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "owner updates" on public.user_languages
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "owner deletes" on public.user_languages
  for delete to authenticated using (user_id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- Audit log (append-only; written by SECURITY DEFINER functions)
-- ---------------------------------------------------------------------------

create table public.audit_logs (
  id          bigint generated always as identity primary key,
  actor_id    uuid references auth.users (id) on delete set null,
  action      text not null,
  target_type text not null,
  target_id   text,
  details     jsonb not null default '{}',
  created_at  timestamptz not null default now()
);
alter table public.audit_logs enable row level security;
create index audit_logs_target_idx on public.audit_logs (target_type, target_id);
create policy "admins read audit log" on public.audit_logs
  for select to authenticated using (public.has_platform_role('admin'));

create or replace function public.write_audit(p_action text, p_target_type text, p_target_id text, p_details jsonb default '{}')
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.audit_logs (actor_id, action, target_type, target_id, details)
  values ((select auth.uid()), p_action, p_target_type, p_target_id, coalesce(p_details, '{}'));
$$;
revoke execute on function public.write_audit(text, text, text, jsonb) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Notifications (inserted only by SECURITY DEFINER triggers/functions)
-- ---------------------------------------------------------------------------

create table public.notifications (
  id         bigint generated always as identity primary key,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  actor_id   uuid references public.profiles (id) on delete set null,
  type       text not null,
  payload    jsonb not null default '{}',
  read_at    timestamptz,
  created_at timestamptz not null default now()
);
alter table public.notifications enable row level security;
create index notifications_user_unread_idx on public.notifications (user_id, created_at desc) where read_at is null;

create policy "owner reads notifications" on public.notifications
  for select to authenticated using (user_id = (select auth.uid()));

create or replace function public.notify(p_user uuid, p_type text, p_payload jsonb)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.notifications (user_id, actor_id, type, payload)
  select p_user, (select auth.uid()), p_type, coalesce(p_payload, '{}')
  where p_user is distinct from (select auth.uid());
$$;
revoke execute on function public.notify(uuid, text, jsonb) from public, anon, authenticated;

create or replace function public.mark_notifications_read(p_ids bigint[] default null)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.notifications
     set read_at = now()
   where user_id = (select auth.uid())
     and read_at is null
     and (p_ids is null or id = any (p_ids));
$$;
revoke execute on function public.mark_notifications_read(bigint[]) from public, anon;
grant execute on function public.mark_notifications_read(bigint[]) to authenticated;
