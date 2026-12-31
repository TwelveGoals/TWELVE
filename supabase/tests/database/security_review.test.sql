-- Fixes from the security review (#143): a closed account writes nothing, suggestions are limited
-- to 5 a day with dates set by the database, and devices belong to a known push service.
begin;
create extension if not exists pgtap with schema extensions;
select plan(24);

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000000a', 'ana@example.com', '{"time_zone": "Asia/Jerusalem"}'),
  ('00000000-0000-0000-0000-00000000000b', 'ben@example.com', '{"time_zone": "Asia/Jerusalem"}'),
  ('00000000-0000-0000-0000-00000000000c', 'dana@example.com', '{"time_zone": "Asia/Jerusalem"}');
insert into public.admins (user_id) values ('00000000-0000-0000-0000-00000000000c');
insert into private.environment (name) values ('staging');
do $$ begin perform private.set_test_clock('2026-11-15 12:00+00'); end $$;

-- Every write path of a user has a restrictive policy for closed accounts.
select results_eq(
  $$select tablename::text collate "default", cmd::text collate "default" from pg_policies
    where schemaname = 'public' and permissive = 'RESTRICTIVE' order by 1, 2$$,
  $$values ('feedback', 'INSERT'), ('feedback', 'UPDATE'), ('journeys', 'INSERT'),
    ('practice_logs', 'DELETE'), ('practice_logs', 'INSERT'), ('practice_logs', 'UPDATE'),
    ('skills', 'INSERT'), ('skills', 'UPDATE'), ('stations', 'UPDATE'),
    ('terms_acceptances', 'INSERT'), ('weekly_checkins', 'INSERT'), ('weekly_checkins', 'UPDATE')$$,
  'closed accounts are stopped on every table a user writes to');

-- Ana starts a journey while her account is open, then closes it.
set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-00000000000a", "role": "authenticated"}';
select is(public.account_is_open(), true, 'an open account');
select lives_ok('insert into public.journeys default values', 'an open account starts a journey');
select lives_ok($$select public.save_push_subscription('https://fcm.googleapis.com/fcm/send/ana', 'p', 'a')$$,
  'and allows her phone');
do $$ begin perform public.close_account(); end $$;
select is(public.account_is_open(), false, 'the account is closed');

-- A closed account writes nothing.
update public.stations set challenge = 'Play a song' where month_index = 1;
select is((select count(*)::int from public.stations where challenge = 'Play a song'), 0,
  'a closed account sets no goal');
select throws_ok($$insert into public.feedback (kind, message, language) values ('bug', 'Hi', 'en')$$,
  '42501', null, 'sends no feedback');
select throws_ok($$insert into public.terms_acceptances (terms_version) values ('2026-12')$$,
  '42501', null, 'accepts no terms');
select throws_ok($$insert into public.skills (category_id, name_en, status, suggested_by)
  values ((select id from public.skill_categories where code = 'music'), 'Banjo', 'pending',
    '00000000-0000-0000-0000-00000000000a')$$,
  '42501', null, 'suggests no skill');
select throws_ok($$select public.save_push_subscription('https://fcm.googleapis.com/fcm/send/ana2', 'p', 'a')$$,
  '42501', null, 'adds no device');

-- What stays open: her settings, signing out (removing the device) and restoring.
select lives_ok($$update public.profiles set language = 'he' where id = '00000000-0000-0000-0000-00000000000a'$$,
  'changes her own settings');
delete from public.push_subscriptions;
reset role;
select is((select count(*)::int from public.push_subscriptions), 0, 'removes her device on signing out');
set local role authenticated;
select is(public.restore_account(), true, 'restores the account');
update public.stations set challenge = 'Play a song' where month_index = 1;
select is((select count(*)::int from public.stations where challenge = 'Play a song'), 1,
  'and sets goals again');

-- Suggestions ----------------------------------------------------------------------

set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-00000000000b", "role": "authenticated"}';
select lives_ok($$insert into public.skills (category_id, name_en, status, suggested_by, created_at, merged_into)
  values ((select id from public.skill_categories where code = 'music'), 'Kazoo', 'pending',
    '00000000-0000-0000-0000-00000000000b', '2020-01-01',
    (select id from public.skills where status = 'published' limit 1))$$,
  'a suggestion with dates and a merge of its own');
select is((select created_at from public.skills where name_en = 'Kazoo'), public.app_now(),
  'gets the database''s date');
select is((select merged_into from public.skills where name_en = 'Kazoo'), null,
  'and is not merged');
select lives_ok($$insert into public.skills (category_id, name_en, status, suggested_by)
  select (select id from public.skill_categories where code = 'music'), 'Skill ' || n, 'pending',
    '00000000-0000-0000-0000-00000000000b' from generate_series(2, 5) n$$,
  'five suggestions in a day');
select throws_ok($$insert into public.skills (category_id, name_en, status, suggested_by)
  values ((select id from public.skill_categories where code = 'music'), 'Skill 6', 'pending',
    '00000000-0000-0000-0000-00000000000b')$$,
  '23514', 'Too many suggestions today', 'a sixth is refused');
reset role;
do $$ begin perform private.set_test_clock('2026-11-16 12:01+00'); end $$;
set local role authenticated;
select lives_ok($$insert into public.skills (category_id, name_en, status, suggested_by)
  values ((select id from public.skill_categories where code = 'music'), 'Skill 6', 'pending',
    '00000000-0000-0000-0000-00000000000b')$$,
  'the next day it is fine');

-- Push services --------------------------------------------------------------------

select lives_ok($$select public.save_push_subscription('https://updates.push.services.mozilla.com/wpush/v2/x', 'p', 'a')$$,
  'Firefox');
select lives_ok($$select public.save_push_subscription('https://web.push.apple.com/x', 'p', 'a')$$,
  'Safari');
select lives_ok($$select public.save_push_subscription('https://wns2-par02p.notify.windows.com/w/?token=x', 'p', 'a')$$,
  'Edge');
select throws_ok($$select public.save_push_subscription('https://evil.example/fcm.googleapis.com/x', 'p', 'a')$$,
  '23514', 'Unknown push service', 'any other address is refused');

select * from finish();
rollback;
