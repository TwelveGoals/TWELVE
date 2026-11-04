-- Test clock (#32): one shifted "now" on staging only, the real time everywhere else.
begin;
create extension if not exists pgtap with schema extensions;
select plan(19);

-- Structure
select has_function('public', 'app_now', 'app_now() exists');
select has_function('public', 'test_clock_status', 'test_clock_status() exists');
select has_function('private', 'set_test_clock', array['timestamp with time zone'], 'set_test_clock() exists');
select has_function('private', 'reset_test_clock', 'reset_test_clock() exists');

-- Without the staging marker (as in production): the real time, and the clock cannot move.
-- now() is fixed inside a transaction, so the comparisons below are exact.
select is(public.app_now(), now(), 'without the marker app_now() is the real time');
select is(public.test_clock_status(), '{"enabled": false, "offset_seconds": 0}'::jsonb,
  'without the marker the status says off');
select throws_ok($$select private.set_test_clock('2026-11-30 23:50+00')$$, 'P0001', null,
  'without the marker the clock cannot be moved');

-- With the marker (as on staging)
insert into private.environment (name) values ('staging');
select is(public.app_now(), now(), 'with the marker and no shift app_now() is still the real time');
select lives_ok($$select private.set_test_clock('2026-11-30 23:50+00')$$, 'on staging the clock can be moved');
select is(public.app_now(), '2026-11-30 23:50+00'::timestamptz, 'app_now() returns the chosen time');
select is((public.test_clock_status() ->> 'enabled')::boolean, true, 'the status says on');
select is((public.test_clock_status() ->> 'offset_seconds')::numeric,
  extract(epoch from '2026-11-30 23:50+00'::timestamptz - now()), 'the status gives the shift in seconds');

-- Removing the marker switches the clock off even if a shift is left behind
delete from private.environment;
select is(public.app_now(), now(), 'a shift left behind is ignored without the marker');
insert into private.environment (name) values ('staging');

-- Reset
select lives_ok($$select private.reset_test_clock()$$, 'the clock can be reset');
select is(public.app_now(), now(), 'after a reset app_now() is the real time');

-- Only staging can be marked
select throws_ok($$insert into private.environment (name) values ('production')$$, '23514', null,
  'only staging can be marked');

-- Users: read the time and the status, never move the clock
set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-00000000000a", "role": "authenticated"}';
select lives_ok('select public.app_now()', 'signed-in users can read app_now()');
select throws_ok($$select private.set_test_clock('2026-11-30 23:50+00')$$, '42501', null,
  'signed-in users cannot move the clock');
reset role;

-- The production check calls the status with the publishable key, as a signed-out visitor
set local role anon;
select lives_ok('select public.test_clock_status()', 'signed-out visitors can read the status');
reset role;

select * from finish();
rollback;
