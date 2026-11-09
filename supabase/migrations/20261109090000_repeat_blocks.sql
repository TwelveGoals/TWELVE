-- Repeat and block rules (rule 5, decision 8) and the pending time zone (rule 8, decision 10). Issue #50.
--
-- Decisions for this migration (9.11):
-- - The result is stored on the station: reached, not reached, or null while the month is open.
--   Only the database writes it (the automatic result from the logs arrives in sprint 4).
-- - Blocks are computed from history on every check, with no table (decision 8), across all of the
--   user's journeys. Only confirmed goals count: a draft not confirmed by the 1st is an empty month.
--   - Reached: the same goal key is blocked for 12 months from the month it was reached.
--   - Not reached: blocked the month after, allowed again from two months later (a one-month gap).
--   - Still in progress (confirmed, no result yet): blocked until it has a result.
--   The same skill at another level has another key, so it is a new challenge.
-- - public.goal_availability() answers the screens with the reason and the date it opens.
--   The stations trigger refuses a blocked goal, so the rule holds even without the screens.
-- - A time zone change made by the user waits as pending while she has a journey, and applies at
--   once before her first journey. The scheduled job of sprint 5 applies the pending zone on the 1st.
-- - "Harder" and "easier" for suggestions are decided in sprint 5, with choosing the next challenge.

alter table public.stations
  add column result text check (result in ('reached', 'not_reached'));

comment on column public.stations.result is
  'The month''s result against the locked goal. Null while open. Written by the database only.';

-- The goal key, in one place: the stations trigger and the availability check build it the same way.
create or replace function private.make_goal_key(
  skill_id uuid, metric_type text, target numeric, unit_id uuid, conditions text[], audience_size integer)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when skill_id is null or metric_type is null then null
    else concat_ws('|', skill_id, metric_type, coalesce(trim_scale(target)::text, ''),
      coalesce(unit_id::text, ''),
      array_to_string(array(select distinct c from unnest(conditions) as c order by c), ','),
      coalesce(audience_size::text, ''))
  end;
$$;

-- Whether a goal key may be used in a given month. Answers {allowed} or
-- {allowed: false, reason: in_progress | reached | not_reached, opens_on}.
create or replace function private.goal_block(uid uuid, key text, month date, exclude_station uuid)
returns jsonb
language sql
stable
set search_path = ''
as $$
  with same as (
    select s.starts_on, s.result
    from public.stations s
    where s.user_id = uid and s.goal_key = key and s.confirmed_at is not null
      and s.id is distinct from exclude_station
  ),
  blocks as (
    select 'in_progress' as reason, null::date as opens_on, 1 as rank
    from same where result is null
    union all
    select 'reached', (starts_on + interval '12 months')::date, 2
    from same where result = 'reached'
      and month >= starts_on and month < starts_on + interval '12 months'
    union all
    select 'not_reached', (starts_on + interval '2 months')::date, 3
    from same where result = 'not_reached'
      and month = (starts_on + interval '1 month')::date
  )
  select coalesce(
    (select jsonb_build_object('allowed', false, 'reason', reason, 'opens_on', opens_on)
     from blocks order by rank, opens_on desc nulls first limit 1),
    jsonb_build_object('allowed', true));
$$;

-- For the screens: may this goal be set on this station? Only for the user's own station.
create or replace function public.goal_availability(
  station_id uuid, skill_id uuid, metric_type text, target numeric, unit_id uuid,
  conditions text[], audience_size integer)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  station public.stations;
  key text := private.make_goal_key(skill_id, metric_type, target, unit_id, conditions, audience_size);
begin
  select * into station from public.stations s where s.id = station_id;
  if station.id is null or station.user_id is distinct from auth.uid() then
    raise exception 'Not your station' using errcode = 'insufficient_privilege';
  end if;
  if key is null then
    return jsonb_build_object('allowed', true);
  end if;
  return private.goal_block(station.user_id, key, station.starts_on, station.id);
end;
$$;

revoke execute on function public.goal_availability(uuid, uuid, text, numeric, uuid, text[], integer)
  from public, anon;
grant execute on function public.goal_availability(uuid, uuid, text, numeric, uuid, text[], integer)
  to authenticated;

-- The stations trigger of #49, now building the key with make_goal_key() and refusing a blocked goal.
create or replace function private.stations_before_update()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  goal_changed boolean;
  block jsonb;
begin
  new.conditions := array(select distinct c from unnest(new.conditions) as c order by c);
  goal_changed := (new.skill_id, new.challenge, new.metric_type, new.target, new.unit_id,
                   new.conditions, new.audience_size)
    is distinct from (old.skill_id, old.challenge, old.metric_type, old.target, old.unit_id,
                      old.conditions, old.audience_size);

  if (goal_changed or new.confirmed_at is distinct from old.confirmed_at)
     and public.app_now() >= private.station_locks_at(old) then
    raise exception 'This month is locked';
  end if;

  if new.skill_id is distinct from old.skill_id and new.skill_id is not null and not exists (
    select 1 from public.skills s
    where s.id = new.skill_id and (s.status = 'published' or s.suggested_by = new.user_id)
  ) then
    raise exception 'This skill is not available' using errcode = 'check_violation';
  end if;

  -- A changed goal needs a new confirmation. A confirmation is stamped by the product clock.
  if goal_changed and new.confirmed_at is not distinct from old.confirmed_at then
    new.confirmed_at := null;
  elsif new.confirmed_at is not null and new.confirmed_at is distinct from old.confirmed_at then
    new.confirmed_at := public.app_now();
  end if;

  new.goal_key := private.make_goal_key(new.skill_id, new.metric_type, new.target, new.unit_id,
    new.conditions, new.audience_size);

  -- Repeat and block rules: checked when the goal is set or confirmed.
  if new.goal_key is not null
     and (goal_changed or (new.confirmed_at is not null and old.confirmed_at is null)) then
    block := private.goal_block(new.user_id, new.goal_key, new.starts_on, new.id);
    if not (block ->> 'allowed')::boolean then
      raise exception 'This goal is blocked: %', block ->> 'reason'
        using errcode = 'check_violation', detail = block::text;
    end if;
  end if;
  return new;
end;
$$;

-- Time zone (rule 8): while the user has a journey, her change waits as pending for next month.
-- Before her first journey it applies at once. The system (no auth.uid()) applies it directly.
create or replace function private.profiles_defer_time_zone()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is not null
     and exists (select 1 from public.journeys j where j.user_id = new.id) then
    new.pending_time_zone := nullif(new.time_zone, old.time_zone);
    new.time_zone := old.time_zone;
  end if;
  return new;
end;
$$;

-- Named to run after profiles_check_time_zones, so the requested zone is validated first.
create trigger profiles_defer_time_zone
  before update of time_zone on public.profiles
  for each row execute function private.profiles_defer_time_zone();

revoke all on function private.make_goal_key(uuid, text, numeric, uuid, text[], integer) from public;
revoke all on function private.goal_block(uuid, text, date, uuid) from public;
revoke all on function private.profiles_defer_time_zone() from public;
