-- Practice logs, weekly check-ins and the automatic result (rule 4, section 12; issue #67).
--
-- Decisions for this migration (16.11, Miri and Odelya):
-- - A log needs a date and minutes. The measured value, a tick per goal condition and a private note
--   are optional: not every session is an attempt at the goal. A done-or-not goal ticks "done" instead
--   of a number. A streak goal is counted by the database from the days with a log, never typed.
-- - Logs only for a confirmed goal, for days of its month up to today (user's time zone), and until
--   the end of the day after the month ends. Then the month is closed: no new logs, edits or deletes.
-- - No limit per day; each log is one session (the gap of #68 counts them).
-- - The result is recalculated on every log change while the window is open: "reached" as soon as one
--   log met the number and every condition, and back to open if that log is deleted or changed.
-- - "Not reached" is written by an hourly job once a confirmed month's window closes without a result.
--   It follows the product clock, so the test clock reaches it within the hour.
-- - Weekly check-ins: a week is Sunday to Saturday in the user's time zone, one per week, open from its
--   Friday until the end of the Tuesday after. A feeling from 1 to 5 and two optional short notes that
--   only the user sees. Sessions and hours for the week are read from the logs, not typed.

-- Helpers ----------------------------------------------------------------------

-- Today in the user's time zone, on the product clock.
create or replace function private.user_today(uid uuid)
returns date
language sql
stable
security definer
set search_path = ''
as $$
  select (public.app_now() at time zone p.time_zone)::date
  from public.profiles p
  where p.id = uid;
$$;

-- The moment a station's logging window closes: the end of the day after its month ends.
create or replace function private.station_closes_at(station public.stations)
returns timestamptz
language sql
stable
security definer
set search_path = ''
as $$
  select (station.starts_on + interval '1 month' + interval '1 day')::timestamp at time zone p.time_zone
  from public.profiles p
  where p.id = station.user_id;
$$;

-- practice_logs ------------------------------------------------------------------

create table public.practice_logs (
  id uuid primary key default gen_random_uuid(),
  station_id uuid not null references public.stations (id) on delete cascade,
  -- Copied from the station by the trigger, for simple policies and lookups.
  user_id uuid not null references auth.users (id) on delete cascade,
  practiced_on date not null,
  minutes smallint not null check (minutes between 1 and 600),
  -- The measured result against the goal's unit, such as 31.5 seconds. Optional.
  value numeric check (value > 0),
  -- "I did it", for a done-or-not goal.
  done boolean not null default false,
  -- The goal's conditions met in this session.
  conditions_met text[] not null default '{}'
    check (conditions_met <@ array['one_go', 'no_mistakes', 'no_help', 'witness', 'audience']),
  -- Only the user sees it.
  note text check (char_length(note) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.practice_logs is
  'One practice session. Open until the day after the station''s month ends.';

create index practice_logs_station_idx on public.practice_logs (station_id, practiced_on);
create index practice_logs_user_idx on public.practice_logs (user_id, practiced_on);

-- Checks a log against its station and the window. Security definer: reads the profile's time zone.
create or replace function private.practice_logs_before_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  station public.stations;
  row_station uuid := case when tg_op = 'DELETE' then old.station_id else new.station_id end;
begin
  if tg_op = 'UPDATE' and new.station_id is distinct from old.station_id then
    raise exception 'A log stays on its station' using errcode = 'check_violation';
  end if;

  select * into station from public.stations s where s.id = row_station;
  -- First, so the messages tell nothing about someone else's station.
  if station.id is null or (auth.uid() is not null and station.user_id is distinct from auth.uid()) then
    raise exception 'Not your station' using errcode = 'insufficient_privilege';
  end if;

  if public.app_now() >= private.station_closes_at(station) then
    raise exception 'Logging for this month is closed';
  end if;

  if tg_op = 'DELETE' then
    return old;
  end if;

  new.user_id := station.user_id;
  new.conditions_met := array(select distinct c from unnest(new.conditions_met) as c order by c);

  if station.confirmed_at is null then
    raise exception 'This month has no confirmed goal' using errcode = 'check_violation';
  end if;
  if new.practiced_on < station.starts_on
     or new.practiced_on >= station.starts_on + interval '1 month' then
    raise exception 'The day is outside this month' using errcode = 'check_violation';
  end if;
  if new.practiced_on > private.user_today(station.user_id) then
    raise exception 'The day has not come yet' using errcode = 'check_violation';
  end if;
  if not new.conditions_met <@ station.conditions then
    raise exception 'Only the goal''s conditions can be ticked' using errcode = 'check_violation';
  end if;
  if new.done and station.metric_type <> 'done' then
    raise exception '"Done" is only for a done-or-not goal' using errcode = 'check_violation';
  end if;
  if new.value is not null and station.metric_type in ('done', 'streak') then
    raise exception 'This goal takes no number' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

create trigger practice_logs_before_change
  before insert or update or delete on public.practice_logs
  for each row execute function private.practice_logs_before_change();

create trigger practice_logs_set_updated_at
  before update on public.practice_logs
  for each row execute function private.set_updated_at();

-- Whether a station's logs meet its goal: one log with the number and every condition, a done-or-not
-- goal ticked "done", or enough days with a log (in a row, or in total) where every condition was met.
create or replace function private.station_goal_met(station public.stations)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  with qualifying as (
    select l.* from public.practice_logs l
    where l.station_id = station.id and l.conditions_met @> station.conditions
  ),
  days as (
    select distinct practiced_on from qualifying
  ),
  runs as (
    select count(*) as length
    from (select practiced_on - (row_number() over (order by practiced_on))::int as run from days) d
    group by run
  )
  select case
    when station.metric_type = 'done' then exists (select 1 from qualifying where done)
    when station.metric_type = 'streak' then
      case (select code from public.units where id = station.unit_id)
        when 'days_in_a_row' then coalesce((select max(length) from runs), 0) >= station.target
        else (select count(*) from days) >= station.target
      end
    else exists (
      select 1 from qualifying q
      where q.value is not null
        and case when (select lower_is_harder from public.units where id = station.unit_id)
              then q.value <= station.target
              else q.value >= station.target end)
  end;
$$;

-- Writes the result while the window is open: reached, or open again.
create or replace function private.refresh_station_result(station_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  station public.stations;
  next_result text;
begin
  select * into station from public.stations s where s.id = station_id;
  if station.id is null or public.app_now() >= private.station_closes_at(station) then
    return;
  end if;
  next_result := case when private.station_goal_met(station) then 'reached' end;
  if next_result is distinct from station.result then
    update public.stations s set result = next_result where s.id = station_id;
  end if;
end;
$$;

create or replace function private.practice_logs_after_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.refresh_station_result(
    case when tg_op = 'DELETE' then old.station_id else new.station_id end);
  return null;
end;
$$;

create trigger practice_logs_after_change
  after insert or update or delete on public.practice_logs
  for each row execute function private.practice_logs_after_change();

create policy "Users read their own logs"
  on public.practice_logs for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users add their own logs"
  on public.practice_logs for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users change their own logs"
  on public.practice_logs for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users delete their own logs"
  on public.practice_logs for delete to authenticated
  using ((select auth.uid()) = user_id);

grant select, delete on public.practice_logs to authenticated;
grant insert (station_id, practiced_on, minutes, value, done, conditions_met, note)
  on public.practice_logs to authenticated;
grant update (practiced_on, minutes, value, done, conditions_met, note)
  on public.practice_logs to authenticated;

-- Closing months: the hourly job ----------------------------------------------------

-- A confirmed month whose window closed without "reached" is "not reached". Returns how many closed.
create or replace function private.close_months()
returns integer
language sql
security definer
set search_path = ''
as $$
  with closed as (
    update public.stations s set result = 'not_reached'
    where s.confirmed_at is not null and s.result is null
      and public.app_now() >= private.station_closes_at(s)
    returning 1
  )
  select count(*)::int from closed;
$$;

create extension if not exists pg_cron;

select cron.schedule('close-months', '7 * * * *', 'select private.close_months()');

-- weekly_checkins ----------------------------------------------------------------

create table public.weekly_checkins (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  -- Set by the trigger: the journey the week falls in.
  journey_id uuid not null references public.journeys (id) on delete cascade,
  week_starts_on date not null check (extract(dow from week_starts_on) = 0),
  feeling smallint not null check (feeling between 1 and 5),
  -- Only the user sees them.
  helped text check (char_length(helped) <= 300),
  hindered text check (char_length(hindered) <= 300),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, week_starts_on)
);

comment on table public.weekly_checkins is
  'How a week went. Open from its Friday until the Tuesday after, in the user''s time zone.';

create index weekly_checkins_journey_idx on public.weekly_checkins (journey_id);

create or replace function private.weekly_checkins_before_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  today date;
begin
  if auth.uid() is not null and new.user_id is distinct from auth.uid() then
    raise exception 'A check-in is written only by its own user' using errcode = 'insufficient_privilege';
  end if;
  if tg_op = 'UPDATE' and new.week_starts_on is distinct from old.week_starts_on then
    raise exception 'A check-in stays on its week' using errcode = 'check_violation';
  end if;

  today := private.user_today(new.user_id);
  if today < new.week_starts_on + 5 then
    raise exception 'This week''s check-in opens on Friday' using errcode = 'check_violation';
  end if;
  if today > new.week_starts_on + 9 then
    raise exception 'This week''s check-in is closed';
  end if;

  if tg_op = 'INSERT' then
    select j.id into new.journey_id
    from public.journeys j
    where j.user_id = new.user_id
      and new.week_starts_on + 6 >= j.starts_on
      and new.week_starts_on < j.starts_on + interval '12 months';
    if new.journey_id is null then
      raise exception 'This week is outside the journey' using errcode = 'check_violation';
    end if;
  end if;
  return new;
end;
$$;

create trigger weekly_checkins_before_change
  before insert or update on public.weekly_checkins
  for each row execute function private.weekly_checkins_before_change();

create trigger weekly_checkins_set_updated_at
  before update on public.weekly_checkins
  for each row execute function private.set_updated_at();

create policy "Users read their own check-ins"
  on public.weekly_checkins for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users add their own check-ins"
  on public.weekly_checkins for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users change their own check-ins"
  on public.weekly_checkins for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

grant select on public.weekly_checkins to authenticated;
grant insert (user_id, week_starts_on, feeling, helped, hindered) on public.weekly_checkins to authenticated;
grant update (feeling, helped, hindered) on public.weekly_checkins to authenticated;

-- Internal helpers are never callable through the API.
revoke all on function private.user_today(uuid) from public;
revoke all on function private.station_closes_at(public.stations) from public;
revoke all on function private.practice_logs_before_change() from public;
revoke all on function private.station_goal_met(public.stations) from public;
revoke all on function private.refresh_station_result(uuid) from public;
revoke all on function private.practice_logs_after_change() from public;
revoke all on function private.close_months() from public;
revoke all on function private.weekly_checkins_before_change() from public;
