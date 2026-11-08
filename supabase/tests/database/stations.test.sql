-- Stations: the structured goal (rule 2), the goal key (decision 6), confirmation, and the lock on
-- the 1st for everyone, admins included (rule 3, decision 7). Decisions of 8.11: a change before the
-- 1st cancels the confirmation; the practice plan stays editable after the lock.
begin;
create extension if not exists pgtap with schema extensions;
select plan(27);

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000000a', 'ana@example.com', '{"time_zone": "Asia/Jerusalem"}'),
  ('00000000-0000-0000-0000-00000000000b', 'ben@example.com', '{"time_zone": "UTC"}');
insert into public.admins (user_id) values ('00000000-0000-0000-0000-00000000000a');
insert into private.environment (name) values ('staging');
do $$ begin perform private.set_test_clock('2026-11-15 12:00+00'); end $$;

-- A suggestion of Ben's that only he may use while it is pending.
insert into public.skills (code, category_id, name_en, default_metric_type, suggested_by) values
  ('bens_idea', (select id from public.skill_categories where code = 'cooking'), 'Pickling', 'done',
   '00000000-0000-0000-0000-00000000000b');

select has_table('public', 'stations', 'stations table exists');
select is(
  (select relrowsecurity from pg_class where oid = 'public.stations'::regclass),
  true, 'RLS is enabled on stations');

-- Ben's journey (starts December)
set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-00000000000b", "role": "authenticated"}';
insert into public.journeys default values;

-- Ana's journey (starts December)
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-00000000000a", "role": "authenticated"}';
insert into public.journeys default values;

-- The goal
select lives_ok($$update public.stations set
    skill_id = (select id from public.skills where code = 'handstand'),
    metric_type = 'duration', target = 30,
    unit_id = (select id from public.units where metric_type = 'duration' and code = 'seconds'),
    conditions = '{one_go,no_help,one_go}',
    sessions_per_week = 4, minutes_per_session = 20
  where month_index = 1$$,
  'a user sets a structured goal and a practice plan');
select is((select conditions from public.stations where month_index = 1), '{no_help,one_go}'::text[],
  'conditions are stored sorted, each once');
select is((select goal_key from public.stations where month_index = 1),
  format('%s|duration|30|%s|no_help,one_go|',
    (select id from public.skills where code = 'handstand'),
    (select id from public.units where metric_type = 'duration' and code = 'seconds')),
  'the goal key is made of skill, metric, number, unit, conditions and audience');

update public.stations set
  skill_id = (select id from public.skills where code = 'handstand'),
  metric_type = 'duration', target = 30.0,
  unit_id = (select id from public.units where metric_type = 'duration' and code = 'seconds'),
  conditions = '{no_help,one_go}'
where month_index = 2;
select is((select goal_key from public.stations where month_index = 2),
  (select goal_key from public.stations where month_index = 1),
  'the same goal written differently (30.0, other order) has the same key');

update public.stations set skill_id = (select id from public.skills where code = 'running') where month_index = 3;
select is((select goal_key from public.stations where month_index = 3), null,
  'a goal without a metric yet has no key');

select throws_ok($$update public.stations set conditions = '{audience}' where month_index = 2$$,
  '23514', null, 'an audience needs a size');
select lives_ok($$update public.stations set conditions = '{audience}', audience_size = 20 where month_index = 2$$,
  'an audience of at least 20 people');
select throws_ok($$update public.stations set conditions = '{blindfolded}' where month_index = 2$$,
  '23514', null, 'only known conditions');
select throws_ok($$update public.stations set
    unit_id = (select id from public.units where metric_type = 'distance' and code = 'km')
  where month_index = 2$$,
  '23503', null, 'the unit belongs to the metric type');
select throws_ok($$update public.stations set metric_type = 'done' where month_index = 2$$,
  '23514', null, 'done or not has no number');
select throws_ok($$update public.stations set skill_id = (select id from public.skills where code = 'bens_idea')
  where month_index = 4$$,
  '23514', null, 'a user cannot pick someone else''s pending suggestion');

-- Confirmation
select lives_ok($$update public.stations set confirmed_at = '2020-01-01' where month_index = 1$$,
  'a user confirms her goal');
select is((select confirmed_at from public.stations where month_index = 1), public.app_now(),
  'the confirmation time comes from the database');
select throws_ok($$update public.stations set confirmed_at = now() where month_index = 3$$,
  '23514', null, 'an incomplete goal cannot be confirmed');
update public.stations set target = 45 where month_index = 1;
select is((select confirmed_at from public.stations where month_index = 1), null,
  'changing a confirmed goal before the 1st cancels the confirmation');
update public.stations set confirmed_at = now() where month_index = 1;

-- What users cannot do
select throws_ok($$update public.stations set starts_on = '2026-11-01' where month_index = 1$$,
  '42501', null, 'the month of a station is fixed');
select throws_ok($$delete from public.stations$$, '42501', null, 'stations are not deleted from the app');

-- 1 December, 00:30 in Jerusalem and still 30 November, 22:30 in UTC
reset role;
do $$ begin perform private.set_test_clock('2026-11-30 22:30+00'); end $$;
set local role authenticated;

select throws_ok($$update public.stations set target = 60 where month_index = 1$$,
  'P0001', 'This month is locked', 'from the 1st the goal is locked');
select throws_ok($$update public.stations set confirmed_at = null where month_index = 1$$,
  'P0001', 'This month is locked', 'and so is its confirmation');
select lives_ok($$update public.stations set sessions_per_week = 5 where month_index = 1$$,
  'the practice plan can still change');
select lives_ok($$update public.stations set target = 25 where month_index = 2$$,
  'next month is still open');

set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-00000000000b", "role": "authenticated"}';
select lives_ok($$update public.stations set
    skill_id = (select id from public.skills where code = 'bens_idea'), metric_type = 'done'
  where month_index = 1$$,
  'in UTC it is still November: Ben can still set December, with his own suggestion');
select is_empty($$select * from public.stations where user_id = '00000000-0000-0000-0000-00000000000a'$$,
  'a user does not see someone else''s stations');

-- Nobody changes a locked goal, not even with full database rights
reset role;
select throws_ok($$update public.stations set target = 60
  where user_id = '00000000-0000-0000-0000-00000000000a' and month_index = 1$$,
  'P0001', 'This month is locked', 'the lock holds for admins and the database owner too');

-- Signed-out visitors
set local role anon;
select throws_ok('select * from public.stations', '42501', null, 'signed-out visitors cannot read stations');

select * from finish();
rollback;
