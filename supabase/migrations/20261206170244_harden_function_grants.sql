-- Hardening after Supabase security advisor review.
-- 1. Pairwise relationship checks (blocks, connections) must not be callable for
--    arbitrary user pairs through /rest/v1/rpc — that would leak private graph data.
--    Policies use caller-scoped wrappers instead.
-- 2. Trigger functions are never meant to be called over RPC.

create or replace function public.is_blocked_with(other uuid)
returns boolean language sql stable security definer set search_path = ''
as $$ select public.is_blocked_between((select auth.uid()), other); $$;

drop policy "self follows" on public.follows;
create policy "self follows" on public.follows
  for insert to authenticated
  with check (follower_id = (select auth.uid()) and not public.is_blocked_with(followee_id));

drop policy "request connection" on public.connections;
create policy "request connection" on public.connections
  for insert to authenticated
  with check (
    requester_id = (select auth.uid())
    and status = 'pending'
    and not public.is_blocked_with(addressee_id)
  );

revoke execute on function public.is_blocked_between(uuid, uuid) from public, anon, authenticated;
revoke execute on function public.are_connected(uuid, uuid) from public, anon, authenticated;
revoke execute on function public.export_my_data() from public, anon;

do $$
declare
  fn text;
begin
  foreach fn in array array[
    'public.handle_new_user()', 'public.group_after_insert()', 'public.group_members_guard()',
    'public.connections_guard()', 'public.posts_guard()', 'public.comments_after_insert()',
    'public.comments_guard()', 'public.ideas_guard()', 'public.team_members_keep_manager()',
    'public.tasks_guard()', 'public.tasks_notify_assignee()', 'public.teams_after_insert()',
    'public.set_updated_at()'
  ] loop
    execute format('revoke execute on function %s from public, anon, authenticated', fn);
  end loop;
end;
$$;

-- Helpers below are referenced by RLS policies evaluated as anon/authenticated, so
-- they stay executable; each only answers questions about the caller's own access.
comment on function public.can_view_profile(uuid) is 'RLS helper: caller-scoped visibility check.';
comment on function public.is_team_member(uuid) is 'RLS helper: is the caller on this team.';

-- Donations are only accessed with the service role; make the deny explicit.
create policy "no api access" on finance.donations for all to public using (false) with check (false);
