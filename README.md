# GCN — Global Collaboration Network

AI-assisted collaboration platform: people find each other, form a team, organize the work and make measurable progress together. Built from the GCN Master PRD v1.0.

**Stack:** Next.js 16 (App Router, Server Actions) · TypeScript · Tailwind CSS 4 · Supabase (Postgres, Auth, Storage) · Row Level Security · Zod · Vitest.

## What's implemented (core journey)

| PRD area | Status |
|---|---|
| 5.1 Auth & onboarding | Email/password sign-up with email confirmation, sign-in/out, onboarding (skills, interests, languages, time zone, availability, visibility), data export, deletion request (7-day grace) |
| 5.2 Profiles | Public/members-only visibility, discoverability toggle, private fields in an owner-only table |
| 5.3 Feed | Posts (update/question/project update), comments, reactions, report |
| 5.5 TeamMatch v0 | Explainable, rules-based suggestions (skills, language, interests, time zone) — never demographics or popularity; dismissible |
| 5.6 IdeaHub | 100-word limit (DB + client), featured 2 days, renew once, searchable archive, roles & skills, collaboration requests with 7-day expiry and rate limits |
| 5.8 ProjectOS | Team created on first accepted request; task board (5 states), assignees, milestones, project state, team thread |
| 5.9 Messaging | Team threads; DM schema requires an accepted connection; moderators cannot read private messages |
| Moderation | Reports queue, moderator-only `moderate()` with audit log; AI cannot act on its own |
| i18n | English + Spanish (cookie, profile, Accept-Language) |

Schema for the rest of the PRD (communities, connections, files, translations, verification, AI runs/recommendations, donations in an isolated `finance` schema) is in place with RLS, ready for UI.

## Security model

- **Every table has RLS**, deny-by-default. Privileged transitions (accept a request, renew an idea, complete a milestone, moderate) are `SECURITY DEFINER` functions with `search_path = ''` and explicit checks.
- Trigger guards stop clients from changing server-owned columns (featured period, moderation flags, task fields for non-managers).
- Server code verifies identity with `auth.getClaims()` (JWT signature), never `getSession()`.
- Same-site redirect validation, POST-only sign-out with origin check, security headers, generic auth errors.
- `scripts/test-db.sh` runs 54 RLS/workflow assertions against real Postgres covering the PRD §12 acceptance tests.

## Getting started

```bash
cp .env.example .env.local   # fill in your Supabase URL + publishable key
npm install
npm run dev
```

Apply the schema to a Supabase project with the Supabase CLI:

```bash
supabase link --project-ref <ref>
supabase db push
```

In Supabase Auth settings set the Site URL and add `<site>/auth/confirm` to redirect URLs. For the email template, use the token-hash link:
`{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email&next=/onboarding`.

Grant the first moderator from the SQL editor (never exposed through the API):

```sql
insert into public.user_roles (user_id, role) values ('<user-uuid>', 'admin');
```

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` / `build` / `start` | Next.js |
| `npm run lint` · `npm run typecheck` · `npm test` | ESLint, TypeScript, Vitest |
| `npm run test:db` | Fresh Postgres DB → migrations → RLS & workflow tests (needs a local superuser; see CI) |

## Next steps (from PRD §11)

1. Moderator queue UI and community (groups) pages — schema and RLS already exist.
2. Account deletion worker (Edge Function or cron using the service role) that processes `account_deletion_requests` after the grace period.
3. AI service layer (provider adapter, usage tracking in `ai_agent_runs`) for idea improvement, project planning and translation.
4. Email notifications and realtime updates (Supabase Realtime) for the team thread.
5. E2E tests (Playwright) for the 14 acceptance scenarios.
