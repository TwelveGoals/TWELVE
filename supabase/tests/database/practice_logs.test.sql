-- Practice logs and the automatic result (rule 4, issue #67). Decisions of 16.11:
-- minutes and a date are required; the measured value and a tick per goal condition are optional;
-- logs only for a confirmed goal, for days of its month up to today, and until the day after the month
-- ends; "reached" at once when one log met the number and every condition, and back to open if that
-- log goes while the window is open; "not reached" written by the hourly job once the window closes.
begin;
create extension if not exists pgtap with schema extensions;
select plan(40);

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000000a', 'ana@example.com', '{"time_zone": "UTC"}'),
  ('00000000-0000-0000-0000-00000000000b', 'ben@example.com', '{"time_zone": "Asia/Jerusalem"}');
insert into private.environment (name) values ('staging');
do $$ begin perform private.set_test_clock('2027-01-15 12:00+00'); end $$;

select has_table('public', 'practice_logs', 'practice_logs exists');
select has_function('private', 'close_months', 'close_months() exists');
select isnt_empty($$select 1 from cron.job where jobname = 'close-months'$$,
  'the hourly job that closes months is scheduled');

-- Ana: journey from Feb 1, 2027. February: a handstand for at least 30 seconds, in one go.
-- March: run 5 km in under 25 minutes. April: done or not. May: 5 days in a row. June: empty.
set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-00000000000a", "role": "authenticated"}';
insert into public.journeys default values;
update public.stations set
  skill_id = (select id from public.skills where code = 'handstand'),
  metric_type = 'duration', target = 30,
  unit_id = (select id from public.units where metric_type = 'duration' and code = 'seconds'),
  conditions = '{one_go}', sessions_per_week = 4, minutes_per_session = 20
where month_index = 1;
update public.stations set
  skill_id = (select id from public.skills where code = 'handstand'),
  metric_type = 'time', target = 25,
  unit_id = (select id from public.units where metric_type = 'time' and code = 'minutes'),
  sessions_per_week = 3, minutes_per_session = 30
where month_index = 2;
update public.stations set
  skill_id = (select id from public.skills where code = 'handstand'),
  metric_type = 'done', sessions_per_week = 3, minutes_per_session = 30
where month_index = 3;
update public.stations set
  skill_id = (select id from public.skills where code = 'handstand'),
  metric_type = 'streak', target = 5,
  unit_id = (select id from public.units where metric_type = 'streak' and code = 'days_in_a_row'),
  sessions_per_week = 7, minutes_per_session = 10
where month_index = 4;
update public.stations set confirmed_at = now() where month_index between 1 and 4;

create temporary view st as
  select month_index, id, result from public.stations
  where user_id = '00000000-0000-0000-0000-00000000000a';
grant select on st to authenticated;

-- Before the month starts
select throws_ok($$insert into public.practice_logs (station_id, practiced_on, minutes)
    values ((select id from st where month_index = 1), '2027-02-01', 20)$$,
  '23514', null, 'no log before the month has started');

-- February 10
reset role;
do $$ begin perform private.set_test_clock('2027-02-10 12:00+00'); end $$;
set local role authenticated;

select lives_ok($$insert into public.practice_logs (station_id, practiced_on, minutes)
    values ((select id from st where month_index = 1), '2027-02-03', 20)$$,
  'a log needs only a date and minutes');
select is((select user_id::text from public.practice_logs limit 1), '00000000-0000-0000-0000-00000000000a',
  'the log belongs to the station''s user');
select throws_ok($$insert into public.practice_logs (station_id, practiced_on, minutes)
    values ((select id from st where month_index = 1), '2027-02-11', 20)$$,
  '23514', null, 'no log for a day that has not come yet');
select throws_ok($$insert into public.practice_logs (station_id, practiced_on, minutes)
    values ((select id from st where month_index = 1), '2027-01-31', 20)$$,
  '23514', null, 'no log for a day outside the station''s month');
select throws_ok($$insert into public.practice_logs (station_id, practiced_on, minutes)
    values ((select id from st where month_index = 1), '2027-02-04', 0)$$,
  '23514', null, 'minutes are at least 1');
select throws_ok($$insert into public.practice_logs (station_id, practiced_on, minutes, conditions_met)
    values ((select id from st where month_index = 1), '2027-02-04', 20, '{no_help}')$$,
  '23514', null, 'only the goal''s own conditions can be ticked');
select throws_ok($$insert into public.practice_logs (station_id, practiced_on, minutes, done)
    values ((select id from st where month_index = 1), '2027-02-04', 20, true)$$,
  '23514', null, '"done" is only for a done-or-not goal');
select lives_ok($$insert into public.practice_logs (station_id, practiced_on, minutes, value)
    values ((select id from st where month_index = 1), '2027-02-04', 20, 30)$$,
  'several logs, the same day or not');
select lives_ok($$insert into public.practice_logs (station_id, practiced_on, minutes)
    values ((select id from st where month_index = 1), '2027-02-04', 15)$$,
  'and more than one on the same day');

-- The number without the condition is not enough
select is((select result from st where month_index = 1), null,
  'the number without "in one go" does not reach the goal');
select lives_ok($$insert into public.practice_logs (station_id, practiced_on, minutes, value, conditions_met)
    values ((select id from st where month_index = 1), '2027-02-05', 20, 29, '{one_go}')$$,
  'a log under the number');
select is((select result from st where month_index = 1), null, 'under the number is not reached');
select lives_ok($$insert into public.practice_logs (station_id, practiced_on, minutes, value, conditions_met)
    values ((select id from st where month_index = 1), '2027-02-06', 20, 31.5, '{one_go,one_go}')$$,
  'a log over the number, in one go');
select is((select result from st where month_index = 1), 'reached', '"reached" shows at once');

-- Deleting the log that reached it, while the window is open
select lives_ok($$delete from public.practice_logs where value = 31.5$$, 'a log can be deleted');
select is((select result from st where month_index = 1), null, 'and the result goes back to open');
select lives_ok($$update public.practice_logs set value = 30, conditions_met = '{one_go}'
    where value = 29$$, 'a log can be edited');
select is((select result from st where month_index = 1), 'reached', 'exactly the number reaches the goal');

-- Someone else's station and logs
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-00000000000b", "role": "authenticated"}';
select is((select count(*)::int from public.practice_logs), 0, 'a user sees only her own logs');
select throws_ok($$insert into public.practice_logs (station_id, practiced_on, minutes)
    values ('00000000-0000-0000-0000-000000000000'::uuid, '2027-02-04', 20)$$,
  '42501', null, 'no log on a station that is not hers');
select is_empty($$update public.practice_logs set minutes = 1 returning id$$,
  'she cannot change someone else''s logs');
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-00000000000a", "role": "authenticated"}';

-- An empty month takes no logs
reset role;
do $$ begin perform private.set_test_clock('2027-06-10 12:00+00'); end $$;
set local role authenticated;
select throws_ok($$insert into public.practice_logs (station_id, practiced_on, minutes)
    values ((select id from st where month_index = 5), '2027-06-02', 20)$$,
  '23514', null, 'an empty month takes no logs');

-- March: time, lower is harder (under 25 minutes)
reset role;
do $$ begin perform private.set_test_clock('2027-03-31 20:00+00'); end $$;
set local role authenticated;
insert into public.practice_logs (station_id, practiced_on, minutes, value)
  values ((select id from st where month_index = 2), '2027-03-20', 30, 26);
select is((select result from st where month_index = 2), null, '26 minutes is not under 25');
insert into public.practice_logs (station_id, practiced_on, minutes, value)
  values ((select id from st where month_index = 2), '2027-03-31', 30, 24.5);
select is((select result from st where month_index = 2), 'reached', '24.5 minutes is');

-- The window: open on the day after the month ends, closed from the day after that
reset role;
do $$ begin perform private.set_test_clock('2027-04-01 23:00+00'); end $$;
set local role authenticated;
select lives_ok($$insert into public.practice_logs (station_id, practiced_on, minutes)
    values ((select id from st where month_index = 2), '2027-03-30', 30)$$,
  'logs can still be completed on the day after the month ends');
reset role;
do $$ begin perform private.set_test_clock('2027-04-02 00:30+00'); end $$;
set local role authenticated;
select throws_ok($$insert into public.practice_logs (station_id, practiced_on, minutes)
    values ((select id from st where month_index = 2), '2027-03-30', 30)$$,
  'P0001', 'Logging for this month is closed', 'then the month is closed to new logs');
select throws_ok($$delete from public.practice_logs where value = 24.5$$,
  'P0001', 'Logging for this month is closed', 'and to deleting');
select is((select result from st where month_index = 2), 'reached', 'the result stays');

-- April: done or not
reset role;
do $$ begin perform private.set_test_clock('2027-04-20 12:00+00'); end $$;
set local role authenticated;
select throws_ok($$insert into public.practice_logs (station_id, practiced_on, minutes, value)
    values ((select id from st where month_index = 3), '2027-04-05', 30, 3)$$,
  '23514', null, 'a done-or-not goal takes no number');
insert into public.practice_logs (station_id, practiced_on, minutes, done)
  values ((select id from st where month_index = 3), '2027-04-05', 30, true);
select is((select result from st where month_index = 3), 'reached', '"I did it" reaches a done-or-not goal');

-- May: 5 days in a row, counted by the database
reset role;
do $$ begin perform private.set_test_clock('2027-05-31 12:00+00'); end $$;
set local role authenticated;
insert into public.practice_logs (station_id, practiced_on, minutes)
  select (select id from st where month_index = 4), d::date, 10
  from generate_series('2027-05-01'::date, '2027-05-04', '1 day') d;
insert into public.practice_logs (station_id, practiced_on, minutes)
  select (select id from st where month_index = 4), d::date, 10
  from generate_series('2027-05-06'::date, '2027-05-09', '1 day') d;
select is((select result from st where month_index = 4), null, 'two runs of 4 days are not 5 in a row');
select throws_ok($$insert into public.practice_logs (station_id, practiced_on, minutes, value)
    values ((select id from st where month_index = 4), '2027-05-10', 10, 5)$$,
  '23514', null, 'a streak is counted, not typed');
insert into public.practice_logs (station_id, practiced_on, minutes)
  values ((select id from st where month_index = 4), '2027-05-05', 10);
select is((select result from st where month_index = 4), 'reached', 'filling the gap makes 9 in a row');

-- The hourly job: February was reached; a month left open closes as "not reached"
reset role;
update public.stations set result = null
where user_id = '00000000-0000-0000-0000-00000000000a' and month_index = 1;
do $$ begin perform private.set_test_clock('2027-03-01 12:00+00'); end $$;
select is(private.close_months(), 0, 'nothing closes on the day after the month ends');
do $$ begin perform private.set_test_clock('2027-03-02 00:00+00'); end $$;
select is(private.close_months(), 1, 'from the day after that, an open month closes');
select is((select result from public.stations
  where user_id = '00000000-0000-0000-0000-00000000000a' and month_index = 1), 'not_reached',
  'as "not reached"');

select * from finish();
rollback;
