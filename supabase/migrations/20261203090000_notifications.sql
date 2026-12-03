-- The bell (issue #92, decisions of 28.11 and 29.11, Odelya and Miri).
--
-- - One row per notification: its type and parameters, never text (DECISIONS.md section 7), so the
--   bell shows it in the user's current language.
-- - A key per notification (dedupe_key), unique per user: the hourly job may run twice, and the
--   same reminder is still added once.
-- - Read: opening the bell marks everything read (mark_notifications_read).
-- - Kept 90 days; the hourly job deletes older ones. The account's deletion deletes them all.
-- - Sent at 19:00 in the user's time zone (product rule 8: the job runs hourly and checks each
--   user's local clock). Every time is the app's clock, so the test clock moves it too.
-- - Types: the reminders of #93 and "this week's check-in is open" (Thursday). #93 adds its
--   reminders to private.send_notifications. Phone notifications (#73) read from here later.

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  type text not null check (type in (
    'checkin_open',
    'empty_month_7', 'empty_month_3', 'empty_month_1',
    'log_on_time'
  )),
  params jsonb not null default '{}' check (jsonb_typeof(params) = 'object'),
  dedupe_key text not null check (char_length(dedupe_key) between 1 and 200),
  created_at timestamptz not null default now(),
  read_at timestamptz,
  unique (user_id, dedupe_key)
);

comment on table public.notifications is
  'The bell. Written only by scheduled jobs; a user reads her own and marks them read.';

create index notifications_user_created_idx on public.notifications (user_id, created_at desc);

create policy "Users read their own notifications"
  on public.notifications for select to authenticated
  using ((select auth.uid()) = user_id);

-- Users only read. Rows are added by private.notify and marked read by mark_notifications_read.
grant select on public.notifications to authenticated;

-- Add a notification once. True when it was new.
create or replace function private.notify(uid uuid, kind text, key text, args jsonb default '{}')
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.notifications (user_id, type, params, dedupe_key, created_at)
  values (uid, kind, args, key, public.app_now())
  on conflict (user_id, dedupe_key) do nothing;
  return found;
end;
$$;

-- Opening the bell: every unread notification of the user becomes read. Returns how many.
create or replace function public.mark_notifications_read()
returns integer
language sql
security definer
set search_path = ''
as $$
  with marked as (
    update public.notifications
    set read_at = public.app_now()
    where user_id = (select auth.uid()) and read_at is null
    returning 1
  )
  select count(*)::int from marked;
$$;

-- The hourly job: for every user whose local hour is 19, the notifications due today.
-- Then the ones older than 90 days are deleted.
create or replace function private.send_notifications()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  sent integer := 0;
  u record;
  week date;
begin
  for u in
    select p.id, (public.app_now() at time zone p.time_zone) as local_now
    from public.profiles p
    where extract(hour from public.app_now() at time zone p.time_zone) = 19
  loop
    -- This week's check-in opens on Thursday morning (#86); the bell says so that evening,
    -- for a week inside the user's journey.
    if extract(dow from u.local_now) = 4 then
      week := u.local_now::date - 4;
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
    -- #93 adds the empty-month and log-on-time reminders here.
  end loop;

  delete from public.notifications where created_at < public.app_now() - interval '90 days';
  return sent;
end;
$$;

revoke all on function private.notify(uuid, text, text, jsonb) from public;
revoke all on function private.send_notifications() from public;
revoke execute on function public.mark_notifications_read() from public, anon;
grant execute on function public.mark_notifications_read() to authenticated;

select cron.schedule('send-notifications', '5 * * * *', 'select private.send_notifications()');
