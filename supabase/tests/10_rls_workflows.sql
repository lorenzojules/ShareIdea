-- RLS and workflow tests covering PRD §12 acceptance scenarios at the data layer.
-- Runs as a superuser and switches into the `anon` / `authenticated` API roles.
-- Any failed expectation raises and aborts the run (ON_ERROR_STOP).

\set alice '''00000000-0000-0000-0000-00000000000a'''
\set bob   '''00000000-0000-0000-0000-00000000000b'''
\set carol '''00000000-0000-0000-0000-00000000000c'''
\set mod   '''00000000-0000-0000-0000-00000000000d'''

create schema if not exists test;
create or replace function test.login(u uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, false);
end;
$$;
create or replace function test.assert(ok boolean, msg text) returns void language plpgsql as $$
begin
  if ok is not true then raise exception 'ASSERTION FAILED: %', msg; end if;
  raise notice 'ok - %', msg;
end;
$$;
grant usage on schema test to anon, authenticated, service_role;
grant execute on all functions in schema test to anon, authenticated, service_role;

-- Fixtures (as superuser, like Supabase Auth would) ---------------------------
insert into auth.users (id, email, raw_user_meta_data) values
  (:alice, 'alice@example.org', '{"display_name":"Alice Author","locale":"en"}'),
  (:bob,   'bob@example.org',   '{"display_name":"Bob Builder","locale":"es"}'),
  (:carol, 'carol@example.org', '{"display_name":"Carol Outsider"}'),
  (:mod,   'mod@example.org',   '{"display_name":"Mod"}');
insert into public.user_roles (user_id, role) values (:mod, 'moderator');

select test.assert((select count(*) = 4 from public.profiles), 'T1 signup trigger creates profiles');
select test.assert((select locale = 'es' from public.profiles where id = :bob), 'T1 signup locale captured');

-- Test 2: profile + visibility -----------------------------------------------
set role authenticated;
select test.login(:alice);
update public.profiles set visibility = 'members', handle = 'alice', onboarded_at = now(), availability = 'part_time', timezone = 'America/Chicago' where id = :alice;
update public.profile_private set legal_name = 'Alice Q. Author' where id = :alice;
insert into public.user_skills (user_id, skill_id) select :alice, id from public.skills where slug = 'product-management';
insert into public.user_interests (user_id, interest_id) select :alice, id from public.interests where slug in ('education','ai');

do $$ begin
  update public.profiles set display_name = 'hacked' where id = '00000000-0000-0000-0000-00000000000b';
  if found then raise exception 'ASSERTION FAILED: could edit another profile'; end if;
end $$;
select test.assert((select display_name from public.profiles where id = :bob) = 'Bob Builder', 'T2 cannot edit another profile');

select test.login(:carol);
update public.profiles set onboarded_at = now(), availability = 'few_hours_week', timezone = 'America/Chicago', handle = 'carol' where id = :carol;
insert into public.user_skills (user_id, skill_id) select :carol, id from public.skills where slug in ('frontend','ux-design');
insert into public.user_interests (user_id, interest_id) select :carol, id from public.interests where slug = 'education';
insert into public.user_languages (user_id, language_code) values (:carol, 'en');
select test.assert((select count(*) = 1 from public.profiles where id = :alice), 'T2 members-only profile visible to signed-in member');
select test.assert((select count(*) = 0 from public.profile_private where id = :alice), 'T2 private fields hidden from other members');

reset role; set role anon;
select set_config('request.jwt.claims', '', false);
select test.assert((select count(*) = 0 from public.profiles where id = :alice), 'T2 members-only profile hidden from visitors');
reset role;

do $$ begin
  set local role authenticated;
  perform test.login('00000000-0000-0000-0000-00000000000b');
  insert into public.user_roles (user_id, role) values ('00000000-0000-0000-0000-00000000000b', 'admin');
  raise exception 'ASSERTION FAILED: self-granted admin';
exception when insufficient_privilege then raise notice 'ok - T14 cannot self-grant platform roles';
end $$;

-- Test 3: feed post -> comment -> notification -------------------------------
set role authenticated;
select test.login(:alice);
insert into public.posts (id, author_id, body) values ('10000000-0000-0000-0000-000000000001', :alice, 'Looking for educators to pilot a tutoring network.');
select test.login(:bob);
insert into public.comments (post_id, author_id, body) values ('10000000-0000-0000-0000-000000000001', :bob, 'Count me in!');
select test.login(:alice);
select test.assert((select count(*) = 1 from public.notifications where type = 'post_commented'), 'T3 author notified of comment');
select test.login(:bob);
select test.assert((select count(*) = 0 from public.notifications where type = 'post_commented'), 'T3 notifications private to recipient');

-- Test 4: idea 100-word limit ------------------------------------------------
select test.login(:alice);
do $$ begin
  insert into public.ideas (author_id, title, description, category)
  values ('00000000-0000-0000-0000-00000000000a', 'Too long idea', repeat('word ', 101), 'education');
  raise exception 'ASSERTION FAILED: 101-word idea accepted';
exception when check_violation then raise notice 'ok - T4 101-word description rejected';
end $$;

insert into public.ideas (id, author_id, title, description, category, language, featured_until, renewal_count)
values ('20000000-0000-0000-0000-000000000001', :alice, 'Peer tutoring network',
        'Connect university students with high-school learners for free weekly tutoring sessions.',
        'education', 'en', now() + interval '1 year', 1);
select test.assert((select featured_until < now() + interval '3 days' and renewal_count = 0
                    from public.ideas where id = '20000000-0000-0000-0000-000000000001'),
                   'T5 lifecycle columns forced server-side on insert');
insert into public.idea_skills (idea_id, skill_id) select '20000000-0000-0000-0000-000000000001', id from public.skills where slug in ('frontend','teaching');
insert into public.idea_roles (id, idea_id, title, skill_id)
select '21000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', 'Frontend developer', id from public.skills where slug = 'frontend';

-- Test 5: lifecycle ----------------------------------------------------------
do $$ begin
  update public.ideas set featured_until = now() + interval '30 days' where id = '20000000-0000-0000-0000-000000000001';
  raise exception 'ASSERTION FAILED: author extended featured period directly';
exception when raise_exception then
  if sqlerrm like 'ASSERTION%' then raise; end if;
  raise notice 'ok - T5 direct featured_until change blocked';
end $$;
select public.renew_idea('20000000-0000-0000-0000-000000000001');
do $$ begin
  perform public.renew_idea('20000000-0000-0000-0000-000000000001');
  raise exception 'ASSERTION FAILED: renewed twice';
exception when invalid_parameter_value then raise notice 'ok - T5 second renewal rejected';
end $$;

-- An expired featured period leaves the idea searchable.
reset role;
update public.ideas set featured_until = now() - interval '1 minute' where id = '20000000-0000-0000-0000-000000000001';
set role authenticated;
select test.login(:carol);
select test.assert((select count(*) = 1 from public.ideas
                     where search @@ plainto_tsquery('simple', 'tutoring') and featured_until < now()),
                   'T5 archived idea remains searchable');

-- Test 6: collaboration request ---------------------------------------------
select test.login(:bob);
select public.submit_collaboration_request('20000000-0000-0000-0000-000000000001', 'I build React apps and tutor math.', '21000000-0000-0000-0000-000000000001');
do $$ begin
  perform public.submit_collaboration_request('20000000-0000-0000-0000-000000000001', 'again', null);
  raise exception 'ASSERTION FAILED: duplicate pending request';
exception when unique_violation then raise notice 'ok - T6 duplicate pending request rejected';
end $$;
select test.login(:carol);
select test.assert((select count(*) = 0 from public.collaboration_requests), 'T6 outsiders cannot see requests');
do $$ begin
  perform public.decide_collaboration_request((select id from public.collaboration_requests limit 1), true);
exception when no_data_found then null;
end $$;
select test.login(:alice);
select test.assert((select count(*) = 1 from public.collaboration_requests where status = 'pending'), 'T6 author sees pending request');
select test.assert((select count(*) = 1 from public.notifications where type = 'collaboration_requested'), 'T6 author notified of request');
select test.login(:bob);
do $$ begin
  perform public.decide_collaboration_request((select id from public.collaboration_requests limit 1), true);
  raise exception 'ASSERTION FAILED: requester accepted own request';
exception when no_data_found then raise notice 'ok - T6 only the author can decide';
end $$;
select test.login(:alice);
select public.decide_collaboration_request((select id from public.collaboration_requests limit 1), true);
select test.assert((select status = 'accepted' from public.collaboration_requests limit 1), 'T6 request accepted');
select test.assert((select filled from public.idea_roles where id = '21000000-0000-0000-0000-000000000001'), 'T6 role marked filled');

-- Test 7: team workspace access ---------------------------------------------
select test.login(:bob);
select test.assert((select count(*) = 1 from public.teams), 'T7 approved member sees team');
select test.assert((select count(*) = 1 from public.notifications where type = 'collaboration_accepted'), 'T7 requester notified of acceptance');
select test.assert((select count(*) = 1 from public.conversations where kind = 'team'), 'T7 member sees team thread');
select test.login(:carol);
select test.assert((select count(*) = 0 from public.teams), 'T7 outsider cannot see team');
select test.assert((select count(*) = 0 from public.projects), 'T7 outsider cannot see private project');
do $$ begin
  insert into public.team_members (team_id, user_id) select id, '00000000-0000-0000-0000-00000000000c' from public.teams;
  if found then raise exception 'ASSERTION FAILED: self-joined team'; end if;
exception when insufficient_privilege then raise notice 'ok - T7 cannot self-join a team';
end $$;

-- Test 8: project manager creates tasks, assigns, completes milestone -------
select test.login(:alice);
insert into public.milestones (id, project_id, title) select '30000000-0000-0000-0000-000000000001', id, 'Pilot with 10 students' from public.projects;
insert into public.tasks (id, project_id, milestone_id, title, assignee_id, created_by)
select '31000000-0000-0000-0000-000000000001', id, '30000000-0000-0000-0000-000000000001', 'Build signup page', :bob, :alice from public.projects;
do $$ begin
  insert into public.tasks (project_id, title, assignee_id, created_by)
  select id, 'Assign outsider', '00000000-0000-0000-0000-00000000000c', '00000000-0000-0000-0000-00000000000a' from public.projects;
  raise exception 'ASSERTION FAILED: assigned non-member';
exception when check_violation then raise notice 'ok - T8 assignee must be a team member';
end $$;

select test.login(:bob);
select test.assert((select count(*) = 1 from public.notifications where type = 'task_assigned'), 'T8 assignee notified');
update public.tasks set status = 'completed' where id = '31000000-0000-0000-0000-000000000001';
select test.assert((select completed_at is not null from public.tasks where id = '31000000-0000-0000-0000-000000000001'), 'T8 assignee completes task');
do $$ begin
  update public.tasks set title = 'renamed by member' where id = '31000000-0000-0000-0000-000000000001';
  raise exception 'ASSERTION FAILED: member edited task title';
exception when raise_exception then
  if sqlerrm like 'ASSERTION%' then raise; end if;
  raise notice 'ok - T8 members may only change status';
end $$;
do $$ begin
  perform public.complete_milestone('30000000-0000-0000-0000-000000000001');
  raise exception 'ASSERTION FAILED: member completed milestone';
exception when no_data_found then raise notice 'ok - T8 only managers complete milestones';
end $$;

select test.login(:alice);
select public.complete_milestone('30000000-0000-0000-0000-000000000001');
select test.assert((select completed_at is not null from public.milestones), 'T8 manager completes milestone');

select test.login(:carol);
select test.assert((select count(*) = 0 from public.tasks), 'T10 outsider cannot read tasks');
select test.assert((select count(*) = 0 from public.milestones), 'T10 outsider cannot read milestones');

-- Test 10: private messages --------------------------------------------------
select test.login(:bob);
insert into public.messages (conversation_id, sender_id, body)
select id, :bob, 'Signup page is done.' from public.conversations where kind = 'team';
select test.login(:carol);
select test.assert((select count(*) = 0 from public.messages), 'T10 outsider cannot read team messages');
do $$ begin
  perform public.start_direct_conversation('00000000-0000-0000-0000-00000000000a');
  raise exception 'ASSERTION FAILED: DM without connection';
exception when insufficient_privilege then raise notice 'ok - T10 DMs require a connection';
end $$;
select test.login(:mod);
select test.assert((select count(*) = 0 from public.messages), 'T10 moderators cannot read private messages');

-- Test 9: TeamMatch ----------------------------------------------------------
select test.login(:alice);
select test.assert((select candidate_id = :carol and 'Frontend development' = any (matched_skills) and shared_language
                      from public.suggest_collaborators('20000000-0000-0000-0000-000000000001') limit 1),
                   'T9 suggestions are explained by skills and language');
select test.assert((select count(*) = 0 from public.suggest_collaborators('20000000-0000-0000-0000-000000000001')
                     where candidate_id = :bob), 'T9 existing team members excluded');
select test.login(:carol);
update public.profiles set discoverable = false where id = :carol;
select test.login(:alice);
select test.assert((select count(*) = 0 from public.suggest_collaborators('20000000-0000-0000-0000-000000000001')),
                   'T9 non-discoverable members excluded');
select test.login(:bob);
do $$ begin
  perform public.suggest_collaborators('20000000-0000-0000-0000-000000000001');
  raise exception 'ASSERTION FAILED: non-author ran matching';
exception when no_data_found then raise notice 'ok - T9 only the author can run matching';
end $$;

-- Test 11: moderation --------------------------------------------------------
select test.login(:carol);
insert into public.reports (reporter_id, target_type, target_id, reason)
values (:carol, 'post', '10000000-0000-0000-0000-000000000001', 'spam');
do $$ begin
  perform public.moderate('post', '10000000-0000-0000-0000-000000000001', 'hide', null, null);
  raise exception 'ASSERTION FAILED: member moderated';
exception when insufficient_privilege then raise notice 'ok - T11 members cannot moderate';
end $$;
select test.login(:mod);
select test.assert((select count(*) = 1 from public.reports where status = 'open'), 'T11 report in moderation queue');
select public.moderate('post', '10000000-0000-0000-0000-000000000001', 'hide', (select id from public.reports limit 1), 'spam');
select test.login(:carol);
select test.assert((select count(*) = 0 from public.posts where id = '10000000-0000-0000-0000-000000000001'), 'T11 hidden post removed from feed');
select test.login(:alice);
do $$ begin
  update public.posts set hidden_at = null where id = '10000000-0000-0000-0000-000000000001';
  raise exception 'ASSERTION FAILED: author unhid post';
exception when raise_exception then
  if sqlerrm like 'ASSERTION%' then raise; end if;
  raise notice 'ok - T11 authors cannot unhide moderated posts';
end $$;
reset role;
select test.assert((select count(*) = 1 from public.audit_logs where action = 'moderation.hide'), 'T11 moderation action logged');
select test.assert((select status = 'actioned' from public.reports limit 1), 'T11 report resolved');

-- Private group join requires approval --------------------------------------
set role authenticated;
select test.login(:alice);
insert into public.groups (id, slug, name, category, visibility, created_by)
values ('40000000-0000-0000-0000-000000000001', 'tutors-private', 'Tutors circle', 'education', 'private', :alice);
select test.login(:bob);
insert into public.group_members (group_id, user_id, role, status)
values ('40000000-0000-0000-0000-000000000001', :bob, 'member', 'active');
reset role;
select test.assert((select status = 'pending' from public.group_members
                     where group_id = '40000000-0000-0000-0000-000000000001' and user_id = :bob),
                   'private group join is pending until approved');

-- Data export and Test 13: account deletion ---------------------------------
set role authenticated;
select test.login(:bob);
select test.assert((select (public.export_my_data() -> 'profile' ->> 'display_name') = 'Bob Builder'), 'export returns own data');
reset role;
delete from auth.users where id = :bob;
select test.assert((select count(*) = 0 from public.profiles where id = :bob), 'T13 deleting the auth user removes the profile');
select test.assert((select count(*) = 0 from public.team_members where user_id = :bob), 'T13 memberships removed');
select test.assert((select count(*) = 1 from public.tasks where assignee_id is null), 'T13 assigned tasks kept but unassigned');

-- Sole manager deleting their account hands the team over instead of blocking deletion.
reset role;
insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000e1', 'erin@example.org');
insert into public.team_members (team_id, user_id) select id, '00000000-0000-0000-0000-0000000000e1' from public.teams;
delete from auth.users where id = :alice;
select test.assert((select role = 'manager' from public.team_members where user_id = '00000000-0000-0000-0000-0000000000e1'),
                   'T13 sole manager deletion promotes remaining member');
do $$ begin
  update public.team_members set role = 'member';
  set constraints all immediate;
  raise exception 'ASSERTION FAILED: team left without manager';
exception when raise_exception then
  if sqlerrm like 'ASSERTION%' then raise; end if;
  raise notice 'ok - team must keep a manager';
end $$;
