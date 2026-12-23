# Backups and restore

Production is backed up every night by `.github/workflows/backup.yml` (#144). Free Supabase keeps no
backups of its own, so this is the only copy. Each backup is three files (roles, schema, data,
auth users included), packed and encrypted with [age](https://github.com/FiloSottile/age), and kept
for 30 days as an artifact of the workflow run.

## Keys

Anyone whose public key is in `.github/backup-recipients.txt` can open a backup with her private key.
Each partner has her own pair.

1. Install age once (Windows): `winget install --id FiloSottile.age` (package name to verify; or
   download from the age releases page on GitHub).
2. Create a pair: `age-keygen -o twelve-backup-key.txt`. It prints the public key (`age1...`).
3. Keep `twelve-backup-key.txt` in a password manager, then delete the file. Never in the repo, never
   in chat. Without it the backups cannot be opened.
4. Add the public key as a new line in `.github/backup-recipients.txt` in a PR. Backups made from then
   on open with either key; older ones only with the keys that were there that night.

## Setup (once)

- Repository secret `PROD_DB_URL`: production's **Session pooler** connection string, from the
  Supabase dashboard (Connect, Session pooler), with the database password in it. Set it with
  `gh secret set PROD_DB_URL --repo TwelveGoals/TWELVE` and paste when asked.
- Failed scheduled runs are emailed by GitHub (to the person who last changed the schedule, to
  verify). Check the Actions tab after the first nights.

## Restore test (now, then every quarter)

Proves a backup really opens and restores. Uses a throwaway local Supabase, never staging or
production. Docker must be running.

1. Download the latest backup: Actions, "Nightly backup", the latest run, the artifact at the bottom.
   Unzip it to get `twelve-prod-YYYY-MM-DD.tar.gz.age`.
2. Open it, in an empty folder outside the repo:
   ```
   age -d -i twelve-backup-key.txt -o backup.tar.gz twelve-prod-YYYY-MM-DD.tar.gz.age
   tar -xzf backup.tar.gz
   ```
   (Take the key out of the password manager into a file for this step, then delete the file.)
3. Start an empty Supabase in that folder (stop the project's own local stack first with
   `npx supabase stop` in the repo, so the ports are free):
   ```
   npx supabase init
   mkdir supabase\.temp
   copy <repo>\supabase\.temp\*-version supabase\.temp\
   npx supabase start
   ```
   The copied files hold the service versions of the hosted projects (saved by `supabase link`), so
   the local auth tables match the backup. Without them an older local auth fails on new columns.
4. Restore into it:
   ```
   $db = docker ps --format "{{.Names}}" | Select-String "supabase_db_" | Select-Object -First 1
   docker cp roles.sql "${db}:/tmp/"; docker cp schema.sql "${db}:/tmp/"; docker cp data.sql "${db}:/tmp/"
   docker exec $db psql -U supabase_admin -d postgres --single-transaction -v ON_ERROR_STOP=1 -f /tmp/roles.sql -f /tmp/schema.sql -c "SET session_replication_role = replica" -f /tmp/data.sql
   ```
5. Compare with production (SQL Editor there, and `docker exec $db psql -U postgres -c "..."` here):
   ```sql
   select (select count(*) from auth.users) users, (select count(*) from public.profiles) profiles,
          (select count(*) from public.stations) stations, (select count(*) from public.practice_logs) logs;
   ```
   The numbers should match production on the night of the backup.
6. Clean up: `npx supabase stop --no-backup` in that folder, then delete the folder, the backup and
   the key file. Write the date and the result as a comment on #144 (or the quarter's issue).

## Restoring for real

Only after a consultation. In short: a new Supabase project, the same command as step 4 against its
Session pooler URL, then everything that is not in the backup: Vault secrets (`account_email_url`,
`account_email_secret`, `push_url`, `push_secret`), Edge Function secrets and deploys, auth settings
(URLs, Google, password length), and the app's environment variables in Cloudflare. Scheduled jobs
(pg_cron) to verify after the restore.
