-- Journeys: one at a time, always starting on the 1st of next month in the user's time zone (rule 1),
-- with its 12 stations created at once.
begin;
create extension if not exists pgtap with schema extensions;
select plan(14);

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000000a', 'ana@example.com', '{"time_zone": "Asia/Jerusalem"}'),
  ('00000000-0000-0000-0000-00000000000b', 'ben@example.com', '{"time_zone": "UTC"}'),
  ('00000000-0000-0000-0000-00000000000c', 'dana@example.com', '{"time_zone": "Asia/Jerusalem"}');

-- Mid-November on the test clock.
insert into private.environment (name) values ('staging');
do $$ begin perform private.set_test_clock('2026-11-15 12:00+00'); end $$;

select has_table('public', 'journeys', 'journeys table exists');
select is(
  (select relrowsecurity from pg_class where oid = 'public.journeys'::regclass),
  true, 'RLS is enabled on journeys');

-- Ana starts a journey
set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-00000000000a", "role": "authenticated"}';
select lives_ok('insert into public.journeys default values', 'a user starts a journey');
select is((select starts_on from public.journeys), '2026-12-01'::date,
  'it starts on the 1st of next month, even mid-month');
select results_eq('select month_index::int, starts_on from public.stations order by month_index',
  $$values (1, '2026-12-01'::date), (2, '2027-01-01'), (3, '2027-02-01'), (4, '2027-03-01'),
    (5, '2027-04-01'), (6, '2027-05-01'), (7, '2027-06-01'), (8, '2027-07-01'), (9, '2027-08-01'),
    (10, '2027-09-01'), (11, '2027-10-01'), (12, '2027-11-01')$$,
  'its 12 stations are created at once, one per month');
select throws_ok('insert into public.journeys default values', '23514', null,
  'a second journey cannot start while the first runs');
select throws_ok($$insert into public.journeys (starts_on) values ('2026-11-01')$$, '42501', null,
  'the start date is not chosen by the user');
select throws_ok('delete from public.journeys', '42501', null, 'a journey is not deleted from the app');

-- Ben
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-00000000000b", "role": "authenticated"}';
select is_empty('select * from public.journeys', 'another user does not see the journey');
select throws_ok($$insert into public.journeys (user_id) values ('00000000-0000-0000-0000-00000000000a')$$,
  '42501', null, 'a user cannot start a journey for someone else');

-- 22:30 UTC on 30 November is already 00:30 on 1 December in Jerusalem.
reset role;
do $$ begin perform private.set_test_clock('2026-11-30 22:30+00'); end $$;
set local role authenticated;
select lives_ok('insert into public.journeys default values', 'Ben starts a journey on 30 November');
select is((select starts_on from public.journeys), '2026-12-01'::date,
  'in UTC it is still November, so his journey starts in December');
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-00000000000c", "role": "authenticated"}';
insert into public.journeys default values;
select is((select starts_on from public.journeys), '2027-01-01'::date,
  'in Jerusalem it is already December, so the journey starts in January');

-- Signed-out visitors
set local role anon;
select throws_ok('select * from public.journeys', '42501', null, 'signed-out visitors cannot read journeys');

select * from finish();
rollback;
