-- Phone notifications (#73): the devices, the kinds a user wants, and the call to the push function
-- on every new notification, only when Vault has its address and secret.
begin;
create extension if not exists pgtap with schema extensions;
select plan(22);

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000000a', 'ana@example.com', '{"time_zone": "Asia/Jerusalem"}'),
  ('00000000-0000-0000-0000-00000000000b', 'ben@example.com', '{"time_zone": "Asia/Jerusalem"}');
update public.profiles set language = 'en' where id = '00000000-0000-0000-0000-00000000000a';

create or replace function pg_temp.calls() returns setof jsonb language sql as $$
  select convert_from(body, 'UTF8')::jsonb from net.http_request_queue order by id;
$$;

-- The kinds -----------------------------------------------------------------------

select is((select push_types from public.profiles where id = '00000000-0000-0000-0000-00000000000a'),
  '{reminders,checkin,summary,admin}'::text[], 'every kind goes to the phone by default (31.12)');
-- Ben unticks all but reminders (Ana chooses hers below).
update public.profiles set push_types = '{reminders}' where id = '00000000-0000-0000-0000-00000000000b';
select is(private.push_kind('empty_month_3'), 'reminders', 'an empty month is a reminder');
select is(private.push_kind('log_on_time'), 'reminders', 'logging on time too');
select is(private.push_kind('checkin_open'), 'checkin', 'the check-in has its own kind');
select is(private.push_kind('month_summary'), 'summary', 'so does the summary');
select is(private.push_kind('skill_suggested'), 'admin', 'and the suggestions for admins');

-- The devices ---------------------------------------------------------------------

set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-00000000000a", "role": "authenticated"}';

select lives_ok($$update public.profiles set push_types = '{reminders,checkin}'
  where id = '00000000-0000-0000-0000-00000000000a'$$, 'Ana chooses her kinds');
select throws_ok($$update public.profiles set push_types = '{chat}'
  where id = '00000000-0000-0000-0000-00000000000a'$$, '23514', null, 'only known kinds');

select lives_ok($$select public.save_push_subscription('https://fcm.googleapis.com/fcm/send/ana-phone', 'p1', 'a1')$$,
  'Ana allows it on her phone');
select lives_ok($$select public.save_push_subscription('https://fcm.googleapis.com/fcm/send/ana-phone', 'p2', 'a2')$$,
  'allowing again on the same phone');
select is((select count(*)::int from public.push_subscriptions), 1, 'keeps one row per device');
select is((select p256dh from public.push_subscriptions), 'p2', 'with the new keys');
select throws_ok($$select public.save_push_subscription('http://push.example/x', 'p', 'a')$$,
  '23514', null, 'only https endpoints');
select throws_ok($$insert into public.push_subscriptions (user_id, endpoint, p256dh, auth)
  values ('00000000-0000-0000-0000-00000000000a', 'https://fcm.googleapis.com/fcm/send/direct', 'p', 'a')$$,
  '42501', null, 'devices are added only through save_push_subscription');
select throws_ok($$select public.push_results('{}', '{}')$$, '42501', null,
  'only the function reports results');

-- Ben signs in on Ana's phone and allows it: the phone moves to him.
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-00000000000b", "role": "authenticated"}';
do $$ begin perform public.save_push_subscription('https://fcm.googleapis.com/fcm/send/ana-phone', 'p3', 'a3'); end $$;
select is((select count(*)::int from public.push_subscriptions), 1, 'Ben sees the phone, now his');
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-00000000000a", "role": "authenticated"}';
select is((select count(*)::int from public.push_subscriptions), 0, 'and Ana no longer does');
do $$ begin perform public.save_push_subscription('https://fcm.googleapis.com/fcm/send/ana-laptop', 'p4', 'a4'); end $$;
reset role;

-- Sending -------------------------------------------------------------------------

-- Without Vault's address and secret, nothing is sent.
do $$ begin perform private.notify('00000000-0000-0000-0000-00000000000a', 'checkin_open', 'k1'); end $$;
select is((select count(*)::int from net.http_request_queue), 0, 'nothing without the push settings');

do $$ begin
  perform vault.create_secret('http://functions.invalid/push', 'push_url');
  perform vault.create_secret('test-secret', 'push_secret');
end $$;

do $$ begin
  -- A kind Ana chose, to her laptop.
  perform private.notify('00000000-0000-0000-0000-00000000000a', 'empty_month_3', 'k2',
                         '{"month": "2027-02-01"}');
  -- A kind she did not choose.
  perform private.notify('00000000-0000-0000-0000-00000000000a', 'month_summary', 'k3');
  -- Ben chose only reminders; the check-in stays in his bell.
  perform private.notify('00000000-0000-0000-0000-00000000000b', 'checkin_open', 'k4');
end $$;
select results_eq($$select * from pg_temp.calls()$$,
  $$values ('{"type": "empty_month_3", "params": {"month": "2027-02-01"}, "language": "en",
              "subscriptions": [{"endpoint": "https://fcm.googleapis.com/fcm/send/ana-laptop", "p256dh": "p4",
                                 "auth": "a4"}]}'::jsonb)$$,
  'one call, for the kind she chose, with her language and her devices only');
select is((select headers->>'x-twelve-secret' from net.http_request_queue limit 1), 'test-secret',
  'with the secret from Vault');

-- A closed account gets nothing on the phone.
update public.profiles set closed_at = now() where id = '00000000-0000-0000-0000-00000000000a';
do $$ begin perform private.notify('00000000-0000-0000-0000-00000000000a', 'empty_month_1', 'k5'); end $$;
select is((select count(*)::int from net.http_request_queue), 1, 'nothing for a closed account');

-- The function's report: a device that got it, and one that is gone.
set local role service_role;
select public.push_results('{https://fcm.googleapis.com/fcm/send/ana-laptop}', '{https://fcm.googleapis.com/fcm/send/ana-phone}');
reset role;
select results_eq($$select endpoint, last_used_at is not null from public.push_subscriptions$$,
  $$values ('https://fcm.googleapis.com/fcm/send/ana-laptop', true)$$,
  'the gone device is deleted and the other marked used');

select * from finish();
rollback;
