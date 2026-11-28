-- Gap and tone (rule 6, issue #68).
--
-- Decisions for this migration (16.11, Odelya):
-- - Planned up to today = floor(sessions per week x days of the month that have ended / 7). Only ended
--   days count, so today is still open for logging; it is fair to a month that starts mid-week.
-- - Done = every log of the station: each log is one session (#67), two on one day are two.
-- - Gap = planned - done, never below 0.
-- - Computed when read, not stored on the station (a change to schema decision 9): with the product
--   clock it is always current, so "once a day and on every log" needs no scheduled job. The jobs of
--   sprint 5 (reminders) call the same function.
-- - Tone: a gap up to 1 gentle, 2 to 3 balanced, 4 or more firm. No message on the 1st, and none once
--   the month has ended (its logging window may still be open).
-- - No row for a month without a confirmed goal (an empty month) or one that has not started.

create or replace function public.station_pace(station_id uuid)
returns table (planned integer, done integer, gap integer, tone text)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  station public.stations;
  today date;
  month_end date;
begin
  select * into station from public.stations s where s.id = station_pace.station_id;
  -- A signed-in user reads only her own stations; the system (no user) reads any.
  if station.id is null or (auth.uid() is not null and station.user_id is distinct from auth.uid()) then
    raise exception 'Not your station' using errcode = 'insufficient_privilege';
  end if;

  today := private.user_today(station.user_id);
  if station.confirmed_at is null or today < station.starts_on then
    return;
  end if;

  month_end := (station.starts_on + interval '1 month')::date;
  planned := (station.sessions_per_week * (least(today, month_end) - station.starts_on)) / 7;
  select count(*)::int into done from public.practice_logs l where l.station_id = station.id;
  gap := greatest(planned - done, 0);
  tone := case
    when today = station.starts_on or today >= month_end then null
    when gap <= 1 then 'gentle'
    when gap <= 3 then 'balanced'
    else 'firm'
  end;
  return next;
end;
$$;

comment on function public.station_pace(uuid) is
  'Sessions planned up to today, done, the gap and its tone (rule 6). Computed on the product clock.';

revoke execute on function public.station_pace(uuid) from public, anon;
grant execute on function public.station_pace(uuid) to authenticated;
