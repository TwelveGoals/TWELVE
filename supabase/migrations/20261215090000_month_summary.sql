-- The month summary on the bell (#120, decisions of 15.12, Odelya).
--
-- A month's summary is ready once the month has ended and its result is set: on the 1st when the
-- goal was reached ("reached" shows at once, rule 4), and on the 2nd when it was not (its logging
-- window closes at the end of the 1st, then private.close_months sets "not reached").
-- The hourly job says so at 19:00 local time, on the day it is ready. A month without a confirmed
-- goal (an empty month) has no summary. Only the last 7 days are looked at, so a summary that was
-- missed (the job down, a time zone change) is still announced, and old months never are.
-- params: the month (its first day) for its name, and its index for the link to its summary.

alter table public.notifications drop constraint notifications_type_check;
alter table public.notifications add constraint notifications_type_check check (type in (
  'checkin_open',
  'empty_month_7', 'empty_month_3', 'empty_month_1',
  'log_on_time',
  'month_summary'
));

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
    where extract(hour from public.app_now() at time zone p.time_zone) = 19
  loop
    today := u.local_now::date;

    -- This week's check-in opens on Thursday morning (#86); the bell says so that evening,
    -- for a week inside the user's journey.
    if extract(dow from u.local_now) = 4 then
      week := today - 4;
      if exists (
        select 1 from public.journeys j
        where j.user_id = u.id
          and week + 6 >= j.starts_on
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

revoke all on function private.send_notifications() from public;
