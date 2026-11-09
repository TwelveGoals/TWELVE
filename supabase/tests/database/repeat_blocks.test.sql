-- Repeat and block rules (rule 5, decision 8) and the pending time zone (rule 8, decision 10).
-- Decisions of 9.11 (#50): the result is stored on the station; a goal with the same key that is
-- still in progress blocks until it has a result; a time zone change waits while a journey exists.
begin;
create extension if not exists pgtap with schema extensions;
select plan(23);

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000000a', 'ana@example.com', '{"time_zone": "UTC"}'),
  ('00000000-0000-0000-0000-00000000000b', 'ben@example.com', '{"time_zone": "UTC"}');
insert into private.environment (name) values ('staging');
do $$ begin perform private.set_test_clock('2027-01-15 12:00+00'); end $$;

select has_function('public', 'goal_availability', 'goal_availability() exists');
select has_column('public', 'stations', 'result', 'stations have a result');

-- The same goal, asked for another month. The view belongs to the test owner, so it lists every
-- station; the function itself checks whose station it is.
create temporary view same_goal as
  select s.month_index,
    public.goal_availability(s.id,
      (select id from public.skills where code = 'handstand'), 'duration', 30,
      (select id from public.units where metric_type = 'duration' and code = 'seconds'), '{}', null) as answer
  from public.stations s;
grant select on same_goal to authenticated;

-- Ana's journey starts on Feb 1, 2027. Month 1 (February): a handstand for 30 seconds, confirmed.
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

-- February still in progress
select is((select answer ->> 'reason' from same_goal where month_index = 2), 'in_progress',
  'the same goal is blocked while it is still in progress');
select throws_ok($$update public.stations set
    skill_id = (select id from public.skills where code = 'handstand'), metric_type = 'duration', target = 30,
    unit_id = (select id from public.units where metric_type = 'duration' and code = 'seconds')
  where month_index = 2$$, '23514', null, 'the database refuses a blocked goal');
select lives_ok($$update public.stations set
    skill_id = (select id from public.skills where code = 'handstand'), metric_type = 'duration', target = 40,
    unit_id = (select id from public.units where metric_type = 'duration' and code = 'seconds')
  where month_index = 2$$, 'the same skill at another level is a new challenge');

-- February not reached: March is the gap month, April opens
reset role;
update public.stations set result = 'not_reached'
where user_id = '00000000-0000-0000-0000-00000000000a' and month_index = 1;
set local role authenticated;
select is((select answer ->> 'reason' from same_goal where month_index = 2), 'not_reached',
  'a goal not reached is blocked the month after');
select is((select answer ->> 'opens_on' from same_goal where month_index = 2), '2027-04-01',
  'and opens after a one-month gap');
select is((select (answer ->> 'allowed')::boolean from same_goal where month_index = 3), true,
  'two months later it is allowed again');
select lives_ok($$update public.stations set
    skill_id = (select id from public.skills where code = 'handstand'), metric_type = 'duration', target = 30,
    unit_id = (select id from public.units where metric_type = 'duration' and code = 'seconds')
  where month_index = 3$$, 'and the database accepts it');
update public.stations set skill_id = null, metric_type = null, target = null, unit_id = null
where month_index = 3;

-- February reached: blocked for 12 months from February
reset role;
update public.stations set result = 'reached'
where user_id = '00000000-0000-0000-0000-00000000000a' and month_index = 1;
set local role authenticated;
select is((select answer ->> 'reason' from same_goal where month_index = 2), 'reached',
  'a reached goal is blocked');
select is((select answer ->> 'opens_on' from same_goal where month_index = 2), '2028-02-01',
  'for 12 months from the month it was reached');
select is((select (answer ->> 'allowed')::boolean from same_goal where month_index = 12), false,
  'the last month of the journey is still blocked');
select throws_ok($$update public.stations set
    skill_id = (select id from public.skills where code = 'handstand'), metric_type = 'duration', target = 30,
    unit_id = (select id from public.units where metric_type = 'duration' and code = 'seconds')
  where month_index = 3$$, '23514', null, 'the database refuses it too');
reset role;
select is((private.goal_block('00000000-0000-0000-0000-00000000000a',
    (select goal_key from public.stations
     where user_id = '00000000-0000-0000-0000-00000000000a' and month_index = 1),
    '2028-02-01', null) ->> 'allowed')::boolean,
  true, 'in the next journey, 12 months later, it opens again');

-- Who may do what
set local role authenticated;
select throws_ok($$update public.stations set result = 'reached' where month_index = 2$$,
  '42501', null, 'users cannot set a result');
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-00000000000b", "role": "authenticated"}';
select throws_ok($$select answer from same_goal limit 1$$, '42501', null,
  'a user cannot ask about someone else''s station');
reset role;
set local role anon;
select throws_ok($$select public.goal_availability(gen_random_uuid(), null, null, null, null, '{}', null)$$,
  '42501', null, 'signed-out visitors cannot ask');
reset role;

-- Time zone: with a journey a change waits for next month; without one it applies now
set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-00000000000a", "role": "authenticated"}';
update public.profiles set time_zone = 'Asia/Jerusalem' where id = '00000000-0000-0000-0000-00000000000a';
reset role;
select is((select time_zone from public.profiles where id = '00000000-0000-0000-0000-00000000000a'), 'UTC',
  'with a journey the time zone does not change mid-month');
select is((select pending_time_zone from public.profiles where id = '00000000-0000-0000-0000-00000000000a'),
  'Asia/Jerusalem', 'the change waits as pending');
set local role authenticated;
update public.profiles set time_zone = 'UTC' where id = '00000000-0000-0000-0000-00000000000a';
reset role;
select is((select pending_time_zone from public.profiles where id = '00000000-0000-0000-0000-00000000000a'),
  null, 'choosing the current time zone again clears the pending one');

set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-00000000000b", "role": "authenticated"}';
update public.profiles set time_zone = 'Europe/London' where id = '00000000-0000-0000-0000-00000000000b';
reset role;
select is((select time_zone from public.profiles where id = '00000000-0000-0000-0000-00000000000b'),
  'Europe/London', 'without a journey the time zone applies at once');
select is((select pending_time_zone from public.profiles where id = '00000000-0000-0000-0000-00000000000b'),
  null, 'and nothing waits');

-- The scheduled job (sprint 5) runs as the system and applies the pending zone on the 1st
set local request.jwt.claims = '{}';
update public.profiles set time_zone = 'Asia/Jerusalem' where id = '00000000-0000-0000-0000-00000000000a';
select is((select time_zone from public.profiles where id = '00000000-0000-0000-0000-00000000000a'),
  'Asia/Jerusalem', 'the system applies a time zone directly');

select * from finish();
rollback;
