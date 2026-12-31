-- Account deletion (#122, decisions of 17.12): closed at once, restored only by the user within 14
-- days, then deleted by the hourly job with everything of hers. No bell while closed.
begin;
create extension if not exists pgtap with schema extensions;
select plan(18);

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000000a', 'ana@example.com', '{"time_zone": "UTC"}'),
  ('00000000-0000-0000-0000-00000000000b', 'ben@example.com', '{"time_zone": "UTC"}');
insert into private.environment (name) values ('staging');
do $$ begin perform private.set_test_clock('2027-01-15 12:00+00'); end $$;

-- Both have a journey (starting 1 February); Ana also suggested a skill and sent feedback.
set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-00000000000a", "role": "authenticated"}';
insert into public.journeys default values;
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-00000000000b", "role": "authenticated"}';
insert into public.journeys default values;
reset role;
update public.skills set suggested_by = '00000000-0000-0000-0000-00000000000a'
where code = 'handstand';
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-00000000000a", "role": "authenticated"}';
insert into public.feedback (user_id, kind, message, language)
values ('00000000-0000-0000-0000-00000000000a', 'idea', 'Lovely app', 'en');

-- Closing
set local role anon;
select throws_ok($$select public.close_account()$$, '42501', null, 'a visitor cannot close an account');
set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-00000000000a", "role": "authenticated"}';
select is(public.close_account(), '2027-01-29 12:00+00'::timestamptz,
  'Ana closes her account: it will be deleted 14 days later');
select is((select closed_at from public.profiles where id = auth.uid()), '2027-01-15 12:00+00'::timestamptz,
  'her account is closed at once');
select is(public.close_account(), '2027-01-29 12:00+00'::timestamptz,
  'closing it again keeps the first date');
select is((select closed_at from public.profiles where id = '00000000-0000-0000-0000-00000000000b'),
  null, 'only her own account closes');
select throws_ok($$update public.profiles set closed_at = null where id = auth.uid()$$,
  '42501', null, 'it is not reopened by a direct edit');
reset role;

-- While closed, the bell adds nothing for her: on 25 January, February starts in a week and has no
-- goal, so Ben is reminded and Ana is not.
do $$ begin perform private.set_test_clock('2027-01-25 19:30+00'); end $$;
select is(private.send_notifications(), 1, 'Ben is reminded');
select is((select count(*)::int from public.notifications
    where user_id = '00000000-0000-0000-0000-00000000000a'), 0, 'no notifications for a closed account');
select is(private.delete_closed_accounts(), 0, 'nothing is deleted before 14 days');

-- Restoring
set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-00000000000b", "role": "authenticated"}';
select is(public.restore_account(), false, 'an open account has nothing to restore');
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-00000000000a", "role": "authenticated"}';
select is(public.restore_account(), true, 'Ana restores her account within the 14 days');
select is((select closed_at from public.profiles where id = auth.uid()), null, 'it is open again');

-- She closes it again on 1 February; on the 15th at noon it is too late to restore.
reset role;
do $$ begin perform private.set_test_clock('2027-02-01 09:00+00'); end $$;
set local role authenticated;
select is(public.close_account(), '2027-02-15 09:00+00'::timestamptz, 'closed again, a new date');
reset role;
do $$ begin perform private.set_test_clock('2027-02-15 09:00+00'); end $$;
set local role authenticated;
select is(public.restore_account(), false, 'after 14 days it cannot be restored');
reset role;

-- The job deletes her, with everything of hers.
select is(private.delete_closed_accounts(), 1, 'the hourly job deletes the account');
select is((select count(*)::int from auth.users where id = '00000000-0000-0000-0000-00000000000a'),
  0, 'she is gone from auth');
select is(
  (select count(*)::int from public.profiles where id = '00000000-0000-0000-0000-00000000000a')
  + (select count(*)::int from public.journeys where user_id = '00000000-0000-0000-0000-00000000000a')
  + (select count(*)::int from public.stations where user_id = '00000000-0000-0000-0000-00000000000a')
  + (select count(*)::int from public.feedback where user_id = '00000000-0000-0000-0000-00000000000a'),
  0, 'her profile, journey, stations and feedback are deleted with her');
select results_eq(
  $$select suggested_by, (select count(*)::int from auth.users) from public.skills where code = 'handstand'$$,
  $$values (null::uuid, 1)$$,
  'her suggested skill stays without her name, and Ben is untouched');

select * from finish();
rollback;
