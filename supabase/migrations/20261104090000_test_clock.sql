-- Test clock (issue #32, decisions of 3.11).
--
-- public.app_now() is the one source of "now" for product rules: the lock on the 1st, month end,
-- reminders, gap and results. Record timestamps (created_at, updated_at) keep the real now().
--
-- One shift for the whole environment, moved forward while time keeps running. It works only where
-- private.environment holds 'staging', a row added by hand on staging and never in a migration.
-- Without it app_now() is now(), and the clock cannot be moved. A daily GitHub Action checks that
-- production reports the clock as off.
--
-- The clock is moved from the SQL Editor: supabase/snippets/test-clock.sql.

create table private.environment (
  name text primary key check (name in ('staging'))
);

comment on table private.environment is 'Empty in production. Staging holds one row: staging.';

-- A single row holds the shift.
create table private.test_clock (
  id boolean primary key default true check (id),
  offset_by interval not null default interval '0'
);

insert into private.test_clock default values;

create or replace function private.is_staging()
returns boolean
language sql
stable
set search_path = ''
as $$
  select exists (select 1 from private.environment where name = 'staging');
$$;

create or replace function public.app_now()
returns timestamptz
language sql
stable
security definer
set search_path = ''
as $$
  select now() + case when private.is_staging() then (select offset_by from private.test_clock) else interval '0' end;
$$;

-- For the app's banner and the production check. Says nothing beyond on or off and the shift.
create or replace function public.test_clock_status()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'enabled', private.is_staging(),
    'offset_seconds',
    case when private.is_staging() then extract(epoch from (select offset_by from private.test_clock)) else 0 end
  );
$$;

revoke execute on function public.app_now() from public, anon;
grant execute on function public.app_now() to authenticated;
revoke execute on function public.test_clock_status() from public;
grant execute on function public.test_clock_status() to anon, authenticated;

-- Moving the clock: SQL Editor only (the private schema is closed to the API).
create or replace function private.set_test_clock(target timestamptz)
returns timestamptz
language plpgsql
set search_path = ''
as $$
begin
  if not private.is_staging() then
    raise exception 'The test clock works on staging only';
  end if;
  update private.test_clock set offset_by = target - now();
  return public.app_now();
end;
$$;

create or replace function private.reset_test_clock()
returns timestamptz
language sql
set search_path = ''
as $$
  update private.test_clock set offset_by = interval '0';
  select public.app_now();
$$;
