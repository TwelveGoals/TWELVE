-- No weekly check-in for the journey's first week when the journey starts on its Thursday or later
-- (Miri, 1.1.2027): 1 January 2027 fell on a Friday, and the check-in opened on the journey's first
-- day. A week now counts when the journey had started by its Wednesday, so the first check-in comes
-- in the first full week. Both the save check and Thursday evening's bell follow it.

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
  if today < new.week_starts_on + 4 then
    raise exception 'This week''s check-in opens on Thursday' using errcode = 'check_violation';
  end if;
  if today > new.week_starts_on + 6 then
    raise exception 'This week''s check-in is closed';
  end if;

  if tg_op = 'INSERT' then
    select j.id into new.journey_id
    from public.journeys j
    where j.user_id = new.user_id
      and new.week_starts_on + 3 >= j.starts_on
      and new.week_starts_on < j.starts_on + interval '12 months';
    if new.journey_id is null then
      raise exception 'This week is outside the journey' using errcode = 'check_violation';
    end if;
  end if;
  return new;
end;
$$;

create or replace function private.send_notifications()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  sent integer := 0;
  u record;
  s record;
  today date;
  week date;
  kind text;
begin
  for u in
    select p.id, (public.app_now() at time zone p.time_zone) as local_now
    from public.profiles p
    where p.closed_at is null
      and extract(hour from public.app_now() at time zone p.time_zone) = 19
  loop
    today := u.local_now::date;

    -- This week's check-in opens on Thursday morning (#86); the bell says so that evening,
    -- for a week inside the user's journey.
    if extract(dow from u.local_now) = 4 then
      week := today - 4;
      if exists (
        select 1 from public.journeys j
        where j.user_id = u.id
          and week + 3 >= j.starts_on
          and week < j.starts_on + interval '12 months'
      ) and private.notify(u.id, 'checkin_open', 'checkin_open:' || week,
                           jsonb_build_object('week', week)) then
        sent := sent + 1;
      end if;
    end if;

    -- A month without a confirmed goal, 7, 3 and 1 days before it starts.
    for s in
      select st.starts_on, st.starts_on - today as days_left
      from public.stations st
      where st.user_id = u.id
        and st.confirmed_at is null
        and st.starts_on - today in (7, 3, 1)
    loop
      kind := 'empty_month_' || s.days_left;
      if private.notify(u.id, kind, kind || ':' || s.starts_on,
                        jsonb_build_object('month', s.starts_on)) then
        sent := sent + 1;
      end if;
    end loop;

    -- This month's goal, two days before the month's last day.
    if today = (date_trunc('month', today) + interval '1 month' - interval '3 days')::date then
      for s in
        select st.starts_on
        from public.stations st
        where st.user_id = u.id
          and st.starts_on = date_trunc('month', today)::date
          and st.confirmed_at is not null
          and st.result is distinct from 'reached'
      loop
        if private.notify(u.id, 'log_on_time', 'log_on_time:' || s.starts_on,
                          jsonb_build_object('month', s.starts_on)) then
          sent := sent + 1;
        end if;
      end loop;
    end if;

    -- A month that ended with its result set: its summary is ready (#120).
    for s in
      select st.starts_on, st.month_index
      from public.stations st
      where st.user_id = u.id
        and st.confirmed_at is not null
        and st.result is not null
        and today >= (st.starts_on + interval '1 month')::date
        and today < (st.starts_on + interval '1 month' + interval '7 days')::date
    loop
      if private.notify(u.id, 'month_summary', 'month_summary:' || s.starts_on,
                        jsonb_build_object('month', s.starts_on, 'index', s.month_index)) then
        sent := sent + 1;
      end if;
    end loop;
  end loop;

  delete from public.notifications where created_at < public.app_now() - interval '90 days';
  return sent;
end;
$$;
