-- Reminders on the bell (#93), from the hourly job at 19:00 local time. Decisions of 28.11 and 29.11:
-- a month without a confirmed goal is reminded 7, 3 and 1 days before it starts, and no more once
-- its goal is confirmed; a month with a goal is reminded to log on time two days before its last day.
-- Not reminded when the goal is already reached (nothing left to log for).
begin;
create extension if not exists pgtap with schema extensions;
select plan(13);

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000000a', 'ana@example.com', '{"time_zone": "UTC"}'),
  ('00000000-0000-0000-0000-00000000000b', 'ben@example.com', '{"time_zone": "Asia/Jerusalem"}');
insert into private.environment (name) values ('staging');
do $$ begin perform private.set_test_clock('2027-01-15 12:00+00'); end $$;

-- Both journeys start on 1 February 2027. Ana (UTC) has confirmed February; March is empty.
-- Ben (Jerusalem, 19:00 there is 17:00 UTC) has nothing confirmed yet.
set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-00000000000a", "role": "authenticated"}';
insert into public.journeys default values;
update public.stations set
  skill_id = (select id from public.skills where code = 'handstand'),
  metric_type = 'duration', target = 30,
  unit_id = (select id from public.units where metric_type = 'duration' and code = 'seconds'),
  sessions_per_week = 4, minutes_per_session = 20
where month_index = 1;
update public.stations set confirmed_at = now() where month_index = 1;
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-00000000000b", "role": "authenticated"}';
insert into public.journeys default values;
reset role;

create or replace function pg_temp.sent() returns setof text language sql as $$
  select (case user_id when '00000000-0000-0000-0000-00000000000a' then 'ana' else 'ben' end)
    || ' ' || type || ' ' || (params->>'month')
  from public.notifications order by created_at, user_id, type;
$$;

-- Monday 25 January: February starts in a week.
do $$ begin perform private.set_test_clock('2027-01-25 17:30+00'); end $$;
select is(private.send_notifications(), 1, 'at 19:30 in Jerusalem, Ben hears February has no goal yet');
do $$ begin perform private.set_test_clock('2027-01-25 19:30+00'); end $$;
select is(private.send_notifications(), 0, 'Ana''s February is confirmed: nothing for her');
select results_eq($$select * from pg_temp.sent()$$, $$values ('ben empty_month_7 2027-02-01')$$,
  'the reminder names the month');

-- Ben confirms February before the next reminder.
set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-00000000000b", "role": "authenticated"}';
update public.stations set
  skill_id = (select id from public.skills where code = 'handstand'),
  metric_type = 'done', sessions_per_week = 3, minutes_per_session = 30
where month_index = 1;
update public.stations set confirmed_at = now() where month_index = 1;
reset role;
do $$ begin perform private.set_test_clock('2027-01-29 17:30+00'); end $$;
select is(private.send_notifications(), 0, 'no more reminders once the goal is confirmed');

-- Monday 22 February: March starts in a week, and Ana's March is empty.
do $$ begin perform private.set_test_clock('2027-02-22 19:30+00'); end $$;
select is(private.send_notifications(), 1, 'Ana hears March has no goal yet, a week before');

-- Friday 26 February, two days before February's last day.
do $$ begin perform private.set_test_clock('2027-02-26 17:30+00'); end $$;
select is(private.send_notifications(), 2,
  'Ben is reminded to log February on time, and that March, 3 days away, has no goal');
select results_eq($$select type from public.notifications
    where user_id = '00000000-0000-0000-0000-00000000000b' and created_at = public.app_now()
    order by type$$,
  $$values ('empty_month_3'), ('log_on_time')$$, 'both, each once');

-- Ana already reached February's goal: only March's reminder, 3 days before.
update public.stations set result = 'reached'
where user_id = '00000000-0000-0000-0000-00000000000a' and month_index = 1;
do $$ begin perform private.set_test_clock('2027-02-26 19:30+00'); end $$;
select is(private.send_notifications(), 1, 'a reached goal gets no log-on-time reminder');
select is((select type from public.notifications
    where user_id = '00000000-0000-0000-0000-00000000000a' order by created_at desc limit 1),
  'empty_month_3', 'but March, 3 days away, is reminded');
select is(private.send_notifications(), 0, 'running again in the same hour adds nothing');

do $$ begin perform private.set_test_clock('2027-02-27 19:30+00'); end $$;
select is(private.send_notifications(), 0, 'nothing on the days between');

-- Sunday 28 February: March starts tomorrow.
do $$ begin perform private.set_test_clock('2027-02-28 19:30+00'); end $$;
select is(private.send_notifications(), 1, 'and the day before March');

select results_eq($$select * from pg_temp.sent()$$,
  $$values ('ben empty_month_7 2027-02-01'), ('ana empty_month_7 2027-03-01'),
           ('ben empty_month_3 2027-03-01'), ('ben log_on_time 2027-02-01'),
           ('ana empty_month_3 2027-03-01'),
           ('ana empty_month_1 2027-03-01')$$,
  'everything sent, each with its month');

select * from finish();
rollback;
