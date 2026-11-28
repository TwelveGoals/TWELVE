-- Journeys and stations (DECISIONS.md section 12, decisions 4, 6 and 7; product rules 1 to 3; issue #49).
--
-- Decisions for this migration (8.11):
-- - A journey's 12 stations are created together with it. An empty month is a station without a goal.
-- - The database sets the start: the 1st of next month in the user's time zone, by app_now() (rule 1).
--   One journey at a time.
-- - The goal lives in the station row (decision 4). Conditions are a list of codes plus an audience size.
-- - Goal key (decision 6): a readable text the database builds from skill, metric, number, unit,
--   conditions (sorted, each once) and audience size. 30 and 30.0 give the same key.
-- - Before the 1st a confirmed goal can change, and any change cancels the confirmation.
-- - From the 1st of the station's month, in the user's time zone, the goal and its confirmation are
--   locked for everyone, admins and the database owner included (rule 3, decision 7). The practice plan
--   stays editable. A goal not confirmed by then stays as a draft and the month counts as empty.

-- journeys ------------------------------------------------------------------

create table public.journeys (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  -- Set by the journeys_before_insert trigger.
  starts_on date not null check (extract(day from starts_on) = 1),
  created_at timestamptz not null default now(),
  unique (user_id, starts_on)
);

comment on table public.journeys is 'A user''s year: 12 stations from the 1st of the month after it was started.';

-- The 1st of next month in the user's time zone, on the product clock.
create or replace function private.next_journey_start(uid uuid)
returns date
language sql
stable
security definer
set search_path = ''
as $$
  select (date_trunc('month', public.app_now() at time zone p.time_zone) + interval '1 month')::date
  from public.profiles p
  where p.id = uid;
$$;

create or replace function private.journeys_before_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Before anything else: this trigger runs ahead of RLS, and its messages must not tell a user
  -- anything about someone else's journey.
  if auth.uid() is not null and new.user_id is distinct from auth.uid() then
    raise exception 'A journey is started only by its own user' using errcode = 'insufficient_privilege';
  end if;
  new.starts_on := private.next_journey_start(new.user_id);
  if new.starts_on is null then
    raise exception 'No profile for this user' using errcode = 'check_violation';
  end if;
  if exists (
    select 1 from public.journeys j
    where j.user_id = new.user_id and j.starts_on > new.starts_on - interval '12 months'
  ) then
    raise exception 'A journey is already running' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

create trigger journeys_before_insert
  before insert on public.journeys
  for each row execute function private.journeys_before_insert();

create index journeys_user_id_idx on public.journeys (user_id);

create policy "Users read their own journeys"
  on public.journeys for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users start their own journey"
  on public.journeys for insert to authenticated
  with check ((select auth.uid()) = user_id);

-- The site inserts default values; the database fills in the rest.
grant select on public.journeys to authenticated;
grant insert (user_id) on public.journeys to authenticated;

-- stations ------------------------------------------------------------------

create table public.stations (
  id uuid primary key default gen_random_uuid(),
  journey_id uuid not null references public.journeys (id) on delete cascade,
  -- Copied from the journey, for simple policies and lookups.
  user_id uuid not null references auth.users (id) on delete cascade,
  month_index smallint not null check (month_index between 1 and 12),
  starts_on date not null check (extract(day from starts_on) = 1),

  -- The goal (rule 2). Empty for an empty month; filled in step by step during journey setup.
  skill_id uuid references public.skills (id),
  -- The user's own words for the challenge, such as "Run 5 km". Not part of the goal key.
  challenge text check (char_length(btrim(challenge)) between 1 and 120),
  metric_type text
    check (metric_type in ('time', 'count', 'duration', 'distance', 'score', 'weight', 'pace', 'streak', 'done')),
  target numeric check (target > 0),
  unit_id uuid,
  conditions text[] not null default '{}'
    check (conditions <@ array['one_go', 'no_mistakes', 'no_help', 'witness', 'audience']),
  -- "In front of an audience of at least N people".
  audience_size integer check (audience_size between 2 and 100000),
  -- Set by the stations_before_update trigger. Null until the goal has a skill and a metric.
  goal_key text,

  -- The practice plan. Stays editable after the lock.
  sessions_per_week smallint check (sessions_per_week between 1 and 7),
  minutes_per_session smallint check (minutes_per_session between 5 and 600),

  -- The explicit confirmation before the 1st (rule 3). The time comes from app_now().
  confirmed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  unique (journey_id, month_index),
  foreign key (unit_id, metric_type) references public.units (id, metric_type),
  constraint stations_target_matches_metric check (
    case
      when metric_type is null or metric_type = 'done' then target is null and unit_id is null
      else target is not null and unit_id is not null
    end),
  constraint stations_audience_has_size check (('audience' = any (conditions)) = (audience_size is not null)),
  constraint stations_confirmed_goal_is_complete check (
    confirmed_at is null
    or (skill_id is not null and metric_type is not null
        and sessions_per_week is not null and minutes_per_session is not null))
);

comment on table public.stations is 'One month of a journey and its goal. Locked from the 1st of its month.';

create index stations_user_id_idx on public.stations (user_id);
create index stations_skill_id_idx on public.stations (skill_id);
create index stations_unit_id_idx on public.stations (unit_id);
create index stations_goal_key_idx on public.stations (user_id, goal_key);

create or replace function private.journeys_after_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.stations (journey_id, user_id, month_index, starts_on)
  select new.id, new.user_id, m, (new.starts_on + make_interval(months => m - 1))::date
  from generate_series(1, 12) as m;
  return new;
end;
$$;

create trigger journeys_after_insert
  after insert on public.journeys
  for each row execute function private.journeys_after_insert();

-- The moment a station locks: midnight at the start of its month, in its user's time zone.
create or replace function private.station_locks_at(station public.stations)
returns timestamptz
language sql
stable
security definer
set search_path = ''
as $$
  select station.starts_on::timestamp at time zone p.time_zone
  from public.profiles p
  where p.id = station.user_id;
$$;

-- Security definer: reads profiles and other users' skills, which users cannot do themselves.
create or replace function private.stations_before_update()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  goal_changed boolean;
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

  new.goal_key := case
    when new.skill_id is null or new.metric_type is null then null
    else concat_ws('|', new.skill_id, new.metric_type, coalesce(trim_scale(new.target)::text, ''),
      coalesce(new.unit_id::text, ''), array_to_string(new.conditions, ','),
      coalesce(new.audience_size::text, ''))
  end;
  return new;
end;
$$;

create trigger stations_before_update
  before update on public.stations
  for each row execute function private.stations_before_update();

create trigger stations_set_updated_at
  before update on public.stations
  for each row execute function private.set_updated_at();

create policy "Users read their own stations"
  on public.stations for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users set their own goals"
  on public.stations for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Stations are created and removed only with their journey.
grant select on public.stations to authenticated;
grant update (skill_id, challenge, metric_type, target, unit_id, conditions, audience_size,
  sessions_per_week, minutes_per_session, confirmed_at)
  on public.stations to authenticated;

-- Internal helpers are never callable through the API.
revoke all on function private.next_journey_start(uuid) from public;
revoke all on function private.journeys_before_insert() from public;
revoke all on function private.journeys_after_insert() from public;
revoke all on function private.station_locks_at(public.stations) from public;
revoke all on function private.stations_before_update() from public;
