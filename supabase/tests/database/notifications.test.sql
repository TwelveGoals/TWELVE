-- The bell (#92): notifications written by the hourly job at 19:00 local time, once each; a user
-- reads only her own and marks them read; kept 90 days.
begin;
create extension if not exists pgtap with schema extensions;
select plan(17);

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000000a', 'ana@example.com', '{"time_zone": "UTC"}'),
  ('00000000-0000-0000-0000-00000000000b', 'ben@example.com', '{"time_zone": "UTC"}'),
  ('00000000-0000-0000-0000-00000000000c', 'carol@example.com', '{"time_zone": "Asia/Jerusalem"}');
insert into private.environment (name) values ('staging');
do $$ begin perform private.set_test_clock('2027-01-15 12:00+00'); end $$;

select has_table('public', 'notifications', 'notifications exists');
select is((select relrowsecurity from pg_class where oid = 'public.notifications'::regclass),
  true, 'RLS is enabled on notifications');

-- Ana and Carol have journeys from 1 February 2027; Ben has none.
set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-00000000000a", "role": "authenticated"}';
insert into public.journeys default values;
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-00000000000c", "role": "authenticated"}';
insert into public.journeys default values;
select throws_ok($$insert into public.notifications (user_id, type, dedupe_key)
    values ('00000000-0000-0000-0000-00000000000c', 'checkin_open', 'x')$$,
  '42501', null, 'a user cannot write notifications');
reset role;

-- Thursday 11 February 2027, the week of Sunday 7 February.
do $$ begin perform private.set_test_clock('2027-02-11 18:30+00'); end $$;
select is(private.send_notifications(), 0, 'nothing before 19:00 in UTC');

do $$ begin perform private.set_test_clock('2027-02-11 17:30+00'); end $$;
select is(private.send_notifications(), 1, 'at 19:30 in Jerusalem, Carol''s bell says the check-in is open');

do $$ begin perform private.set_test_clock('2027-02-11 19:30+00'); end $$;
select is(private.send_notifications(), 1, 'at 19:30 in UTC, Ana''s too, and not Ben''s, who has no journey');
select is(private.send_notifications(), 0, 'running again in the same hour adds nothing');

do $$ begin perform private.set_test_clock('2027-02-12 19:30+00'); end $$;
select is(private.send_notifications(), 0, 'nothing on Friday');

-- Thursday 28 January: its week ends before the journey starts.
do $$ begin perform private.set_test_clock('2027-01-28 19:30+00'); end $$;
select is(private.send_notifications(), 0, 'no check-in notification for a week outside the journey');

-- Reading and marking read
do $$ begin perform private.set_test_clock('2027-02-13 10:00+00'); end $$;
set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-00000000000a", "role": "authenticated"}';
select results_eq($$select type, params->>'week', read_at is null from public.notifications$$,
  $$values ('checkin_open', '2027-02-07', true)$$, 'Ana sees her one notification, unread, with its week');
select throws_ok($$update public.notifications set read_at = now()$$,
  '42501', null, 'it is not changed directly');
select is(public.mark_notifications_read(), 1, 'opening the bell marks it read');
select is((select read_at from public.notifications), '2027-02-13 10:00+00'::timestamptz,
  'at the app''s time');
select is(public.mark_notifications_read(), 0, 'and there is nothing left to mark');

set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-00000000000b", "role": "authenticated"}';
select is((select count(*)::int from public.notifications), 0, 'Ben sees no one else''s');
select is(public.mark_notifications_read(), 0, 'and marks no one else''s read');
reset role;

-- Kept 90 days
do $$ begin perform private.set_test_clock('2027-05-14 12:00+00'); end $$;
do $$ begin perform private.send_notifications(); end $$;
select is((select count(*)::int from public.notifications), 0, 'after 90 days they are deleted');

select * from finish();
rollback;
