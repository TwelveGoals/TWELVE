-- Account deletion (#122, decisions of 17.12, Odelya; product rule 11; schema decision 13).
--
-- - Closing: the user closes her own account from settings (public.close_account). It is closed at
--   once: profiles.closed_at is set, and the app shows only the restore screen.
-- - Restoring: within 14 days, after signing in, one tap (public.restore_account). Signing in alone
--   does not restore, so a habitual sign-in cannot cancel a deletion by mistake.
-- - Deleting: an hourly job (private.delete_closed_accounts) deletes the user from auth.users 14
--   days after closing. Every table of hers is deleted with it (on delete cascade); a skill she
--   suggested stays in the library without her name (on delete set null).
-- - While closed: no bell notifications are added.
-- - Every time is the app's clock, so the test clock moves it too.
-- The emails (closing, restored, deleted) come in a second step of #122.

create or replace function private.deletion_due(closed_at timestamptz)
returns timestamptz
language sql
immutable
set search_path = ''
as $$
  select closed_at + interval '14 days';
$$;

-- Closes the signed-in user's account. Returns when it will be deleted.
create or replace function public.close_account()
returns timestamptz
language plpgsql
security definer
set search_path = ''
as $$
declare
  closed timestamptz;
begin
  if auth.uid() is null then
    raise exception 'Not signed in' using errcode = 'insufficient_privilege';
  end if;
  update public.profiles
  set closed_at = coalesce(closed_at, public.app_now())
  where id = auth.uid()
  returning closed_at into closed;
  return private.deletion_due(closed);
end;
$$;

-- Restores the signed-in user's closed account, while its 14 days last. True when restored.
create or replace function public.restore_account()
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Not signed in' using errcode = 'insufficient_privilege';
  end if;
  update public.profiles
  set closed_at = null
  where id = auth.uid()
    and closed_at is not null
    and public.app_now() < private.deletion_due(closed_at);
  return found;
end;
$$;

-- The hourly job: deletes every account closed 14 days ago or more. Returns how many.
create or replace function private.delete_closed_accounts()
returns integer
language sql
security definer
set search_path = ''
as $$
  with gone as (
    delete from auth.users u
    using public.profiles p
    where p.id = u.id
      and p.closed_at is not null
      and public.app_now() >= private.deletion_due(p.closed_at)
    returning 1
  )
  select count(*)::int from gone;
$$;

revoke all on function private.deletion_due(timestamptz) from public;
revoke all on function private.delete_closed_accounts() from public;
revoke execute on function public.close_account() from public, anon;
revoke execute on function public.restore_account() from public, anon;
grant execute on function public.close_account() to authenticated;
grant execute on function public.restore_account() to authenticated;

select cron.schedule('delete-closed-accounts', '9 * * * *', 'select private.delete_closed_accounts()');

-- The bell skips closed accounts: the same job as 20261215090000_month_summary.sql, with
-- "p.closed_at is null" in its first query.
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
