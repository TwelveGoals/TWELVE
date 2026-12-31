-- The month summary on the bell (#120, decisions of 15.12): once a month has ended and its result is
-- set, the hourly job says its summary is ready, at 19:00 local time: on the 1st when the goal was
-- reached, on the 2nd when it was not (the window closes at the end of the 1st). Only for a month
-- with a confirmed goal, once, and only in the 7 days after the month ends.
begin;
create extension if not exists pgtap with schema extensions;
select plan(11);

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000000a', 'ana@example.com', '{"time_zone": "UTC"}'),
  ('00000000-0000-0000-0000-00000000000b', 'ben@example.com', '{"time_zone": "Asia/Jerusalem"}');
insert into private.environment (name) values ('staging');
do $$ begin perform private.set_test_clock('2027-01-15 12:00+00'); end $$;

-- Both journeys start on 1 February 2027, and both confirm February. March stays empty.
-- Ana is in UTC; Ben in Jerusalem, where 19:00 is 17:00 UTC.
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
update public.stations set
  skill_id = (select id from public.skills where code = 'handstand'),
  metric_type = 'done', sessions_per_week = 3, minutes_per_session = 30
where month_index = 1;
update public.stations set confirmed_at = now() where month_index = 1;
reset role;

create or replace function pg_temp.summaries() returns setof text language sql as $$
  select (case user_id when '00000000-0000-0000-0000-00000000000a' then 'ana' else 'ben' end)
    || ' ' || (params->>'month') || ' ' || (params->>'index')
  from public.notifications where type = 'month_summary' order by created_at, user_id;
$$;

-- Ana reaches February's goal mid-month.
update public.stations set result = 'reached'
where user_id = '00000000-0000-0000-0000-00000000000a' and month_index = 1;

do $$ begin perform private.set_test_clock('2027-02-28 19:30+00'); end $$;
do $$ begin perform private.send_notifications(); end $$;
select is((select count(*)::int from pg_temp.summaries()), 0,
  'no summary while the month is still going, even when reached');

-- Monday 1 March, 19:00 in Jerusalem: Ben's February has no result yet (it can still be logged).
do $$ begin perform private.set_test_clock('2027-03-01 17:30+00'); end $$;
do $$ begin perform private.send_notifications(); end $$;
select is((select count(*)::int from pg_temp.summaries()), 0,
  'on the 1st, a month without a result has no summary yet');

-- 19:00 in UTC: Ana's reached February is ready on the 1st.
do $$ begin perform private.set_test_clock('2027-03-01 19:30+00'); end $$;
select is(private.send_notifications(), 1, 'at 19:00 in UTC, Ana''s summary');
select results_eq($$select * from pg_temp.summaries()$$, $$values ('ana 2027-02-01 1')$$,
  'a reached month is ready on the 1st, with its month and index');
select is(private.send_notifications(), 0, 'running again in the same hour adds nothing');

-- Tuesday 2 March: Ben's window closed at midnight, February is not reached.
do $$ begin perform private.set_test_clock('2027-03-02 17:30+00'); end $$;
select is(private.close_months(), 1, 'Ben''s February closes as not reached');
do $$ begin perform private.send_notifications(); end $$;
select results_eq($$select * from pg_temp.summaries()$$,
  $$values ('ana 2027-02-01 1'), ('ben 2027-02-01 1')$$,
  'a month not reached is ready on the 2nd');

-- A missed run is caught up within the week, and never after it.
delete from public.notifications where user_id = '00000000-0000-0000-0000-00000000000a';
do $$ begin perform private.set_test_clock('2027-03-08 19:30+00'); end $$;
do $$ begin perform private.send_notifications(); end $$;
select is((select count(*)::int from pg_temp.summaries() s where s like 'ana%'), 0,
  'a week after the month ended, no summary is announced');
do $$ begin perform private.set_test_clock('2027-03-07 19:30+00'); end $$;
do $$ begin perform private.send_notifications(); end $$;
select is((select count(*)::int from pg_temp.summaries() s where s like 'ana%'), 1,
  'up to then, a missed one is still announced');

-- Thursday 1 April: March was empty for both, so it has no summary.
do $$ begin perform private.set_test_clock('2027-04-01 17:30+00'); end $$;
do $$ begin perform private.close_months(); end $$;
do $$ begin perform private.send_notifications(); end $$;
do $$ begin perform private.set_test_clock('2027-04-02 19:30+00'); end $$;
do $$ begin perform private.close_months(); end $$;
do $$ begin perform private.send_notifications(); end $$;
select is((select count(*)::int from pg_temp.summaries() s where s like '%2027-03-01%'), 0,
  'an empty month has no summary');

select throws_ok($$insert into public.notifications (user_id, type, dedupe_key)
    values ('00000000-0000-0000-0000-00000000000a', 'something_else', 'x')$$,
  '23514', null, 'other types are still refused');

select * from finish();
rollback;
