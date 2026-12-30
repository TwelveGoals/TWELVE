# Supabase guide

Day-to-day work with the database: migrations, tests, admins and the test clock. To run the site locally, start with the [README](../README.md#getting-started).

## Schema changes

Local development works against the staging project (`twelve-staging`). Database schema changes are written only as files in `supabase/migrations`, go through a PR, and are applied only after merging:

```bash
npx supabase login                                         # once per computer
npx supabase link --project-ref dwzzubsghxkvvnwgzslf       # once, asks for the staging database password
npm run db:push                                            # after every merge that includes a migration
npm run db:types                                           # then regenerate the types
```

Never create or change tables in the Supabase dashboard.

## Database tests

Every rule in the database (RLS, triggers, functions) has a pgTAP test in `supabase/tests/database`, written before the migration. They run against a local Supabase in Docker, never against staging:

```bash
npx supabase start     # Docker Desktop must be running. The first run downloads a few GB
npm run db:test
npx supabase stop      # when done, frees the memory
```

CI runs the same tests on every PR that changes `supabase/`.

## Adding an admin

Admins are added by hand in each environment (staging and production), never in a migration, so no emails are committed. In the Supabase dashboard, SQL Editor:

```sql
insert into public.admins (user_id)
select id from auth.users where email = 'name@example.com';
```

The user must have signed up first.

## Test clock (staging only)

Product rules read the time from `app_now()`, never from `now()` or the browser clock. On staging the clock can jump forward to test the lock on the 1st, month end, reminders and results. Ready-made lines are in `supabase/snippets/test-clock.sql`; paste them into the SQL Editor of `twelve-staging`:

```sql
select private.set_test_clock('2026-11-30 23:50 Asia/Jerusalem');  -- jump there, time keeps running
select private.reset_test_clock();                                 -- back to the real time
```

The clock moves all of staging for everyone, and the site shows a banner while it is moved. It works only where `private.environment` holds `staging`, a row added by hand on staging once and never in production. The "Production test clock" GitHub Action checks every day that production reports it off (repository variables `PROD_SUPABASE_URL` and `PROD_SUPABASE_PUBLISHABLE_KEY`).

## Network

Commands that connect to the database (`db push`, `migration list`, `link`) need ports 5432 and 6543. The university guest Wi-Fi (HUJI-guest) blocks them. Run them from home or a phone hotspot.
