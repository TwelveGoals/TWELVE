-- Gap and tone (rule 6, issue #68). Decisions of 16.11 (Odelya):
-- planned = floor(sessions per week x days of the month that have ended / 7), so today is still open;
-- done = every log of the station (each log is one session, #67); gap = planned - done, never below 0;
-- computed when read, with the product clock, not stored (no daily job needed before sprint 5);
-- tone: up to 1 gentle, 2 to 3 balanced, 4 or more firm, none on the 1st and none after the month.
begin;
create extension if not exists pgtap with schema extensions;
select plan(25);

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000000a', 'ana@example.com', '{"time_zone": "UTC"}'),
  ('00000000-0000-0000-0000-00000000000b', 'ben@example.com', '{"time_zone": "Asia/Jerusalem"}');
insert into private.environment (name) values ('staging');
do $$ begin perform private.set_test_clock('2027-01-15 12:00+00'); end $$;

select has_function('public', 'station_pace', array['uuid'], 'station_pace(uuid) exists');

-- Ana: journey from Feb 1, 2027. February: 4 sessions a week. March: an empty month.
set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-00000000000a", "role": "authenticated"}';
insert into public.journeys default values;
update public.stations set
  skill_id = (select id from public.skills where code = 'handstand'),
  metric_type = 'duration', target = 30,
  unit_id = (select id from public.units where metric_type = 'duration' and code = 'seconds'),
  sessions_per_week = 4, minutes_per_session = 20, confirmed_at = now()
where month_index = 1;

-- The views are owned by the test runner, so only station_pace() decides who sees what.
reset role;
create temporary view feb as
  select p.* from public.stations s, public.station_pace(s.id) p
  where s.user_id = '00000000-0000-0000-0000-00000000000a' and s.month_index = 1;
create temporary view mar as
  select p.* from public.stations s, public.station_pace(s.id) p
  where s.user_id = '00000000-0000-0000-0000-00000000000a' and s.month_index = 2;
grant select on feb, mar to authenticated;
set local role authenticated;

select is_empty($$select * from feb$$, 'no pace before the month starts');

-- February 1: nothing planned yet, and no message
reset role;
do $$ begin perform private.set_test_clock('2027-02-01 12:00+00'); end $$;
set local role authenticated;
select results_eq($$select planned, done, gap, tone from feb$$,
  $$values (0, 0, 0, null::text)$$, 'on the 1st: nothing planned and no tone');

-- February 2: one day has ended, 4/7 of a session is not a session yet
reset role;
do $$ begin perform private.set_test_clock('2027-02-02 12:00+00'); end $$;
set local role authenticated;
select results_eq($$select planned, gap, tone from feb$$,
  $$values (0, 0, 'gentle')$$, 'on the 2nd: a message, and it is gentle');

-- February 8: a whole week has ended, 4 sessions planned, none done
reset role;
do $$ begin perform private.set_test_clock('2027-02-08 12:00+00'); end $$;
set local role authenticated;
select results_eq($$select planned, done, gap, tone from feb$$,
  $$values (4, 0, 4, 'firm')$$, 'a week with no session: gap 4, firm');

-- Every log changes it at once
insert into public.practice_logs (station_id, practiced_on, minutes)
  select id, '2027-02-03', 20 from public.stations
  where user_id = '00000000-0000-0000-0000-00000000000a' and month_index = 1;
select results_eq($$select done, gap, tone from feb$$,
  $$values (1, 3, 'balanced')$$, 'one log: gap 3, balanced');
insert into public.practice_logs (station_id, practiced_on, minutes)
  select id, '2027-02-05', 20 from public.stations
  where user_id = '00000000-0000-0000-0000-00000000000a' and month_index = 1;
select results_eq($$select done, gap, tone from feb$$,
  $$values (2, 2, 'balanced')$$, 'two logs: gap 2, still balanced');
insert into public.practice_logs (station_id, practiced_on, minutes)
  select id, '2027-02-08', 20 from public.stations
  where user_id = '00000000-0000-0000-0000-00000000000a' and month_index = 1;
select results_eq($$select done, gap, tone from feb$$,
  $$values (3, 1, 'gentle')$$, 'a log for today counts: gap 1, gentle');
insert into public.practice_logs (station_id, practiced_on, minutes)
  select id, '2027-02-08', 15 from public.stations
  where user_id = '00000000-0000-0000-0000-00000000000a' and month_index = 1;
select results_eq($$select done, gap from feb$$,
  $$values (4, 0)$$, 'two logs on the same day are two sessions');
insert into public.practice_logs (station_id, practiced_on, minutes)
  select id, '2027-02-07', 20 from public.stations
  where user_id = '00000000-0000-0000-0000-00000000000a' and month_index = 1;
select results_eq($$select done, gap, tone from feb$$,
  $$values (5, 0, 'gentle')$$, 'ahead of the plan: the gap does not go below 0');
delete from public.practice_logs where practiced_on = '2027-02-07';
select is((select done from feb), 4, 'a deleted log no longer counts');

-- February 15: two weeks ended, 8 planned
reset role;
do $$ begin perform private.set_test_clock('2027-02-15 12:00+00'); end $$;
set local role authenticated;
select results_eq($$select planned, done, gap, tone from feb$$,
  $$values (8, 4, 4, 'firm')$$, 'two weeks: 8 planned, 4 done, firm');

-- February 28, the last day: 27 days ended
reset role;
do $$ begin perform private.set_test_clock('2027-02-28 12:00+00'); end $$;
set local role authenticated;
select is((select planned from feb), 15, 'the last day: floor(4 x 27 / 7) = 15');
select isnt((select tone from feb), null, 'the last day still has a message');

-- March 1, the logging window of February is still open: the whole month is planned, no message
reset role;
do $$ begin perform private.set_test_clock('2027-03-01 12:00+00'); end $$;
set local role authenticated;
select results_eq($$select planned, done, gap from feb$$,
  $$values (16, 4, 12)$$, 'after the month: the whole month, 4 x 28 / 7 = 16');
select is((select tone from feb), null, 'after the month: no message');
select is_empty($$select * from mar$$, 'an empty month (no confirmed goal) has no pace');

-- Ben, in Jerusalem: the day turns by his clock, not UTC
reset role;
do $$ begin perform private.set_test_clock('2027-01-15 12:00+00'); end $$;
set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-00000000000b", "role": "authenticated"}';
insert into public.journeys default values;
update public.stations set
  skill_id = (select id from public.skills where code = 'handstand'),
  metric_type = 'duration', target = 30,
  unit_id = (select id from public.units where metric_type = 'duration' and code = 'seconds'),
  sessions_per_week = 7, minutes_per_session = 10, confirmed_at = now()
where month_index = 1;
reset role;
create temporary view ben as
  select p.* from public.stations s, public.station_pace(s.id) p
  where s.user_id = '00000000-0000-0000-0000-00000000000b' and s.month_index = 1;
grant select on ben to authenticated;

do $$ begin perform private.set_test_clock('2027-01-31 22:30+00'); end $$;
set local role authenticated;
select results_eq($$select planned, tone from ben$$,
  $$values (0, null::text)$$, 'Jan 31 22:30 UTC is already Feb 1 in Jerusalem: no message');
reset role;
do $$ begin perform private.set_test_clock('2027-02-03 22:30+00'); end $$;
set local role authenticated;
select results_eq($$select planned, gap, tone from ben$$,
  $$values (3, 3, 'balanced')$$, 'Feb 4 in Jerusalem: 3 days ended, 3 sessions planned');

-- Access
select throws_ok($$select * from feb$$, '42501', null, 'a user cannot read someone else''s pace');
select throws_ok($$select * from public.station_pace(gen_random_uuid())$$, '42501', null,
  'an unknown station tells nothing');
reset role;
set local role anon;
select throws_ok($$select * from public.station_pace(gen_random_uuid())$$, '42501', null,
  'signed-out visitors cannot ask');
reset role;

-- The system (no signed-in user, such as the scheduled jobs of sprint 5) can read it
reset request.jwt.claims;
select is((select planned from public.stations s, public.station_pace(s.id) p
  where s.user_id = '00000000-0000-0000-0000-00000000000b' and s.month_index = 1), 3,
  'the system can read any station''s pace');
select is((select count(*)::int from public.stations s, public.station_pace(s.id) p), 2,
  'only confirmed months that have started have a pace');
select is((select pg_typeof(gap)::text from public.station_pace(
  (select id from public.stations where user_id = '00000000-0000-0000-0000-00000000000a'
   and month_index = 1))), 'integer', 'the numbers are integers');

select * from finish();
rollback;
