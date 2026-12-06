-- Reminders on the bell (#93; decisions of 28.11 and 29.11, Odelya and Miri; product rule 7).
--
-- Added to the hourly job of #92 (private.send_notifications), at 19:00 in each user's time zone:
-- - A month without a confirmed goal: 7, 3 and 1 days before it starts (empty_month_7, _3, _1).
--   They stop once its goal is confirmed, since each is checked at its own day.
-- - A month with a confirmed goal: one reminder to log on time, two days before its last day
--   (log_on_time), since months have 28 to 31 days. Not sent once the goal is reached: nothing is
--   left to log for.
-- - Each carries the month (its first day) in params.month, so the bell names it in the user's
--   language, and is added once (the key is the type and the month).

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
  end loop;

  delete from public.notifications where created_at < public.app_now() - interval '90 days';
  return sent;
end;
$$;

revoke all on function private.send_notifications() from public;
