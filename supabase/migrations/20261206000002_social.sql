-- GCN social graph: communities, follows, connections, posts, comments, reactions.

-- ---------------------------------------------------------------------------
-- Communities (groups)
-- ---------------------------------------------------------------------------

create type public.group_category as enum (
  'education', 'science', 'technology', 'ai', 'entrepreneurship',
  'art', 'environment', 'community_development', 'humanitarian'
);
create type public.group_visibility as enum ('public', 'private');
create type public.group_role as enum ('admin', 'member');
create type public.membership_status as enum ('active', 'pending');

create table public.groups (
  id          uuid primary key default gen_random_uuid(),
  slug        text not null unique check (slug ~ '^[a-z0-9-]{3,60}$'),
  name        text not null check (char_length(name) between 3 and 80),
  description text check (char_length(description) <= 2000),
  guidelines  text check (char_length(guidelines) <= 4000),
  category    public.group_category not null,
  visibility  public.group_visibility not null default 'public',
  created_by  uuid references public.profiles (id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
alter table public.groups enable row level security;
create trigger groups_updated_at before update on public.groups
  for each row execute function public.set_updated_at();

create table public.group_members (
  group_id   uuid not null references public.groups (id) on delete cascade,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  role       public.group_role not null default 'member',
  status     public.membership_status not null default 'active',
  created_at timestamptz not null default now(),
  primary key (group_id, user_id)
);
alter table public.group_members enable row level security;
create index group_members_user_idx on public.group_members (user_id);

create or replace function public.is_group_member(g uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.group_members
    where group_id = g and user_id = (select auth.uid()) and status = 'active'
  );
$$;

create or replace function public.is_group_admin(g uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.group_members
    where group_id = g and user_id = (select auth.uid()) and status = 'active' and role = 'admin'
  );
$$;

create or replace function public.can_view_group(g uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.groups gr
    where gr.id = g and (gr.visibility = 'public' or public.is_group_member(g) or public.is_moderator())
  );
$$;

create policy "groups visible if public or member" on public.groups
  for select to anon, authenticated using (visibility = 'public' or public.is_group_member(id) or public.is_moderator());
create policy "members create groups" on public.groups
  for insert to authenticated with check (created_by = (select auth.uid()));
create policy "admins update groups" on public.groups
  for update to authenticated using (public.is_group_admin(id)) with check (public.is_group_admin(id));

-- Creator becomes the first admin.
create or replace function public.group_after_insert()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.group_members (group_id, user_id, role, status)
  values (new.id, new.created_by, 'admin', 'active');
  return new;
end;
$$;
create trigger group_after_insert after insert on public.groups
  for each row execute function public.group_after_insert();

create policy "members visible with group" on public.group_members
  for select to anon, authenticated using (public.can_view_group(group_id) or user_id = (select auth.uid()));

-- Joining: self only, always as plain member. Public groups activate immediately;
-- private groups create a pending request (enforced in trigger below).
create policy "self joins as member" on public.group_members
  for insert to authenticated
  with check (user_id = (select auth.uid()) and role = 'member');
create policy "admins manage membership" on public.group_members
  for update to authenticated using (public.is_group_admin(group_id)) with check (public.is_group_admin(group_id));
create policy "leave or admin removes" on public.group_members
  for delete to authenticated using (user_id = (select auth.uid()) or public.is_group_admin(group_id));

create or replace function public.group_members_guard()
returns trigger language plpgsql set search_path = ''
as $$
declare
  g_vis public.group_visibility;
begin
  -- Server-side functions (e.g. the group creation trigger) run as the owner.
  if current_user not in ('anon', 'authenticated') then
    return new;
  end if;

  if tg_op = 'INSERT' then
    select visibility into g_vis from public.groups where id = new.group_id;
    -- Only public groups activate immediately; anything else needs admin approval.
    if g_vis = 'public' then
      new.status := 'active';
    else
      new.status := 'pending';
    end if;
    new.role := 'member';
  end if;

  if tg_op = 'UPDATE' and (new.user_id <> old.user_id or new.group_id <> old.group_id) then
    raise exception 'membership identity is immutable';
  end if;
  return new;
end;
$$;
create trigger group_members_guard before insert or update on public.group_members
  for each row execute function public.group_members_guard();

-- ---------------------------------------------------------------------------
-- Follows & connections
-- ---------------------------------------------------------------------------

create table public.follows (
  follower_id uuid not null references public.profiles (id) on delete cascade,
  followee_id uuid not null references public.profiles (id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (follower_id, followee_id),
  check (follower_id <> followee_id)
);
alter table public.follows enable row level security;
create index follows_followee_idx on public.follows (followee_id);

create policy "follows visible to members" on public.follows
  for select to authenticated using (true);
create policy "self follows" on public.follows
  for insert to authenticated
  with check (follower_id = (select auth.uid()) and not public.is_blocked_between(follower_id, followee_id));
create policy "self unfollows" on public.follows
  for delete to authenticated using (follower_id = (select auth.uid()));

create type public.connection_status as enum ('pending', 'accepted', 'declined');

create table public.connections (
  id           uuid primary key default gen_random_uuid(),
  requester_id uuid not null references public.profiles (id) on delete cascade,
  addressee_id uuid not null references public.profiles (id) on delete cascade,
  status       public.connection_status not null default 'pending',
  created_at   timestamptz not null default now(),
  responded_at timestamptz,
  check (requester_id <> addressee_id)
);
alter table public.connections enable row level security;
-- One connection record per unordered pair.
create unique index connections_pair_uidx on public.connections
  (least(requester_id, addressee_id), greatest(requester_id, addressee_id));

create policy "parties see connection" on public.connections
  for select to authenticated
  using ((select auth.uid()) in (requester_id, addressee_id));
create policy "request connection" on public.connections
  for insert to authenticated
  with check (
    requester_id = (select auth.uid())
    and status = 'pending'
    and not public.is_blocked_between(requester_id, addressee_id)
  );
create policy "addressee responds" on public.connections
  for update to authenticated
  using (addressee_id = (select auth.uid()) and status = 'pending')
  with check (addressee_id = (select auth.uid()) and status in ('accepted', 'declined'));
create policy "either party removes" on public.connections
  for delete to authenticated using ((select auth.uid()) in (requester_id, addressee_id));

create or replace function public.connections_guard()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' then
    if new.requester_id <> old.requester_id or new.addressee_id <> old.addressee_id then
      raise exception 'connection parties are immutable';
    end if;
    new.responded_at := now();
    if new.status = 'accepted' then
      perform public.notify(new.requester_id, 'connection_accepted', jsonb_build_object('connection_id', new.id));
    end if;
  else
    perform public.notify(new.addressee_id, 'connection_requested', jsonb_build_object('connection_id', new.id));
  end if;
  return new;
end;
$$;
create trigger connections_guard before insert or update on public.connections
  for each row execute function public.connections_guard();

create or replace function public.are_connected(a uuid, b uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.connections
    where status = 'accepted'
      and least(requester_id, addressee_id) = least(a, b)
      and greatest(requester_id, addressee_id) = greatest(a, b)
  );
$$;

-- ---------------------------------------------------------------------------
-- Posts, comments, reactions
-- ---------------------------------------------------------------------------

create type public.post_kind as enum ('post', 'question', 'project_update');

create table public.posts (
  id          uuid primary key default gen_random_uuid(),
  author_id   uuid not null references public.profiles (id) on delete cascade,
  group_id    uuid references public.groups (id) on delete cascade,
  kind        public.post_kind not null default 'post',
  body        text not null check (char_length(body) between 1 and 5000),
  language    text references public.languages (code),
  visibility  public.visibility not null default 'public',
  hidden_at   timestamptz,          -- set by moderators
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
alter table public.posts enable row level security;
create trigger posts_updated_at before update on public.posts
  for each row execute function public.set_updated_at();
create index posts_created_idx on public.posts (created_at desc);
create index posts_author_idx on public.posts (author_id, created_at desc);
create index posts_group_idx on public.posts (group_id, created_at desc) where group_id is not null;

create or replace function public.can_view_post(p uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.posts po
    where po.id = p
      and (
        po.author_id = (select auth.uid())
        or public.is_moderator()
        or (
          po.hidden_at is null
          and not public.is_blocked_between(po.author_id, (select auth.uid()))
          and (
            (po.group_id is null and (po.visibility = 'public' or (select auth.uid()) is not null))
            or (po.group_id is not null and public.can_view_group(po.group_id))
          )
        )
      )
  );
$$;

create policy "posts visible per audience" on public.posts
  for select to anon, authenticated using (public.can_view_post(id));
create policy "author creates post" on public.posts
  for insert to authenticated
  with check (
    author_id = (select auth.uid())
    and hidden_at is null
    and (group_id is null or public.is_group_member(group_id))
  );
create policy "author edits post" on public.posts
  for update to authenticated
  using (author_id = (select auth.uid()))
  with check (author_id = (select auth.uid()));
create policy "author or moderator deletes post" on public.posts
  for delete to authenticated using (author_id = (select auth.uid()) or public.is_moderator());

-- Authors cannot un-hide moderated posts or move them between groups.
create or replace function public.posts_guard()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if current_user not in ('anon', 'authenticated') then
    return new;
  end if;
  if new.hidden_at is distinct from old.hidden_at and not public.is_moderator() then
    raise exception 'only moderators may change hidden_at';
  end if;
  if new.group_id is distinct from old.group_id or new.author_id <> old.author_id then
    raise exception 'post author and group are immutable';
  end if;
  return new;
end;
$$;
create trigger posts_guard before update on public.posts
  for each row execute function public.posts_guard();

create table public.comments (
  id         uuid primary key default gen_random_uuid(),
  post_id    uuid not null references public.posts (id) on delete cascade,
  parent_id  uuid references public.comments (id) on delete cascade,
  author_id  uuid not null references public.profiles (id) on delete cascade,
  body       text not null check (char_length(body) between 1 and 2000),
  hidden_at  timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.comments enable row level security;
create trigger comments_updated_at before update on public.comments
  for each row execute function public.set_updated_at();
create index comments_post_idx on public.comments (post_id, created_at);

create policy "comments visible with post" on public.comments
  for select to anon, authenticated
  using (public.can_view_post(post_id) and (hidden_at is null or author_id = (select auth.uid()) or public.is_moderator()));
create policy "member comments on visible post" on public.comments
  for insert to authenticated
  with check (author_id = (select auth.uid()) and hidden_at is null and public.can_view_post(post_id));
create policy "author edits comment" on public.comments
  for update to authenticated using (author_id = (select auth.uid())) with check (author_id = (select auth.uid()));
create policy "author or moderator deletes comment" on public.comments
  for delete to authenticated using (author_id = (select auth.uid()) or public.is_moderator());

create or replace function public.comments_after_insert()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  post_author uuid;
begin
  select author_id into post_author from public.posts where id = new.post_id;
  perform public.notify(post_author, 'post_commented',
    jsonb_build_object('post_id', new.post_id, 'comment_id', new.id));
  return new;
end;
$$;
create trigger comments_after_insert after insert on public.comments
  for each row execute function public.comments_after_insert();

create or replace function public.comments_guard()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if current_user not in ('anon', 'authenticated') then
    return new;
  end if;
  if new.hidden_at is distinct from old.hidden_at and not public.is_moderator() then
    raise exception 'only moderators may change hidden_at';
  end if;
  if new.post_id <> old.post_id or new.author_id <> old.author_id then
    raise exception 'comment post and author are immutable';
  end if;
  return new;
end;
$$;
create trigger comments_guard before update on public.comments
  for each row execute function public.comments_guard();

create type public.reaction_kind as enum ('like', 'insightful', 'support');

create table public.reactions (
  post_id    uuid not null references public.posts (id) on delete cascade,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  kind       public.reaction_kind not null default 'like',
  created_at timestamptz not null default now(),
  primary key (post_id, user_id, kind)
);
alter table public.reactions enable row level security;

create policy "reactions visible with post" on public.reactions
  for select to anon, authenticated using (public.can_view_post(post_id));
create policy "self reacts" on public.reactions
  for insert to authenticated with check (user_id = (select auth.uid()) and public.can_view_post(post_id));
create policy "self unreacts" on public.reactions
  for delete to authenticated using (user_id = (select auth.uid()));

create table public.saved_posts (
  user_id    uuid not null references public.profiles (id) on delete cascade,
  post_id    uuid not null references public.posts (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, post_id)
);
alter table public.saved_posts enable row level security;
create policy "owner manages saved posts" on public.saved_posts
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and public.can_view_post(post_id));
