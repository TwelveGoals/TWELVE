# Twelve

A platform for the "12 skills in 12 months" challenge. Background, decisions and rules live in [CLAUDE.md](CLAUDE.md) and [DECISIONS.md](DECISIONS.md).

## Running locally

Requirements: Node.js 24 (LTS), Git, VS Code.

```bash
npm install
cp .env.example .env.local   # then fill in the values from Supabase (staging)
npm run dev                  # the site runs at the address printed in the terminal
```

## Commands

| Command                  | What it does                                                                 |
| ------------------------ | ---------------------------------------------------------------------------- |
| `npm run dev`            | Dev server with hot reload                                                   |
| `npm run build`          | Type check and build to `dist`                                               |
| `npm run typecheck`      | Type check only                                                              |
| `npm run lint`           | ESLint                                                                       |
| `npm run format`         | Format code with Prettier                                                    |
| `npm run i18n:check`     | Check that en.json and he.json have the same keys                            |
| `npm test`               | Unit tests (Vitest)                                                          |
| `npm run test:e2e`       | End-to-end tests (Playwright). First time: `npx playwright install chromium` |
| `npm run supabase:check` | Check that .env.local connects to a Supabase project                         |
| `npm run db:types`       | Generate TypeScript types from the database schema (staging)                 |
| `npm run db:push`        | Apply new migrations to the linked project                                   |
| `npm run db:test`        | Database tests (pgTAP) against the local Supabase                            |

## Supabase

Local development works against the staging project (`twelve-staging`). Database schema changes are written only as files in `supabase/migrations`, go through a PR, and are applied only after merging:

```bash
npx supabase login                                         # once per computer
npx supabase link --project-ref dwzzubsghxkvvnwgzslf       # once, asks for the staging database password
npm run db:push                                            # after every merge that includes a migration
npm run db:types                                           # then regenerate the types
```

Never create or change tables in the Supabase dashboard.

**Database tests:** every rule in the database (RLS, triggers, functions) has a pgTAP test in `supabase/tests/database`, written before the migration. They run against a local Supabase in Docker, never against staging:

```bash
npx supabase start     # Docker Desktop must be running. The first run downloads a few GB
npm run db:test
npx supabase stop      # when done, frees the memory
```

CI runs the same tests on every PR that changes `supabase/`.

**Adding an admin:** admins are added by hand in each environment (staging and production), never in a migration, so no emails are committed. In the Supabase dashboard, SQL Editor:

```sql
insert into public.admins (user_id)
select id from auth.users where email = 'name@example.com';
```

The user must have signed up first.

**Test clock (staging only):** product rules read the time from `app_now()`, never from `now()` or the browser clock. On staging the clock can jump forward to test the lock on the 1st, month end, reminders and results. Ready-made lines are in `supabase/snippets/test-clock.sql`; paste them into the SQL Editor of `twelve-staging`:

```sql
select private.set_test_clock('2026-11-30 23:50 Asia/Jerusalem');  -- jump there, time keeps running
select private.reset_test_clock();                                 -- back to the real time
```

The clock moves all of staging for everyone, and the site shows a banner while it is moved. It works only where `private.environment` holds `staging`, a row added by hand on staging once and never in production. The "Production test clock" GitHub Action checks every day that production reports it off (repository variables `PROD_SUPABASE_URL` and `PROD_SUPABASE_PUBLISHABLE_KEY`).

**Network:** commands that connect to the database (`db push`, `migration list`, `link`) need ports 5432 and 6543. The university guest Wi-Fi (HUJI-guest) blocks them. Run them from home or a phone hotspot.

## Sites

| Environment | Branch       | URL                                    | Supabase         |
| ----------- | ------------ | -------------------------------------- | ---------------- |
| Production  | `main`       | https://twelve-goals.pages.dev         | `twelve-prod`    |
| Staging     | `develop`    | https://develop.twelve-goals.pages.dev | `twelve-staging` |
| PR preview  | other branch | Link shown in the PR                   | `twelve-staging` |

Hosted on Cloudflare Pages (project `twelve-goals`). The `VITE_SUPABASE_*` variables are set there separately for Production and Preview.

## Structure

```
src/
  app/        entry point, routes, providers
  features/   one folder per feature
  domain/     product rules as pure, tested calculations
  shared/     ui, hooks, lib
  locales/    en.json, he.json
  styles/     tokens.css, global.css
supabase/     migrations, functions, seed
e2e/          Playwright tests
scripts/      tooling (e.g. translation key parity check)
```

## Workflow

`main` = production, `develop` = staging. One branch per task (`feat/`, `fix/`, `chore/`), a pull request into `develop`, green checks and the other partner's approval before merging.
