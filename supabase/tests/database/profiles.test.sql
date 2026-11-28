-- Profiles: created on sign-up, private to their owner, validated by the database.
begin;
create extension if not exists pgtap with schema extensions;
select plan(51);

-- Two users signing up. Ana passes metadata (as email sign-up does), Ben passes none (as Google may).
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000000a', 'ana@example.com',
   '{"full_name": "Ana Levi", "language": "en", "time_zone": "Asia/Jerusalem"}'),
  ('00000000-0000-0000-0000-00000000000b', 'ben@example.com', '{}');

-- Structure
select has_table('public', 'profiles', 'profiles table exists');
select is(
  (select relrowsecurity from pg_class where oid = 'public.profiles'::regclass),
  true, 'RLS is enabled on profiles');

-- Created automatically on sign-up
select is((select count(*) from public.profiles), 2::bigint, 'a profile is created for every new user');
select is((select display_name from public.profiles where id = '00000000-0000-0000-0000-00000000000a'),
  'Ana Levi', 'display name comes from sign-up metadata');
select is((select language from public.profiles where id = '00000000-0000-0000-0000-00000000000a'),
  'en', 'language comes from sign-up metadata');
select is((select time_zone from public.profiles where id = '00000000-0000-0000-0000-00000000000a'),
  'Asia/Jerusalem', 'time zone comes from sign-up metadata');

-- Defaults when nothing is passed
select is((select display_name from public.profiles where id = '00000000-0000-0000-0000-00000000000b'),
  null, 'no display name without metadata');
select is((select username from public.profiles where id = '00000000-0000-0000-0000-00000000000b'),
  null, 'username stays empty until the tour');
select is((select language from public.profiles where id = '00000000-0000-0000-0000-00000000000b'),
  'he', 'language defaults to Hebrew');
select is((select theme from public.profiles where id = '00000000-0000-0000-0000-00000000000b'),
  'system', 'theme defaults to system');
select is((select time_zone from public.profiles where id = '00000000-0000-0000-0000-00000000000b'),
  'UTC', 'time zone defaults to UTC until the browser reports it');
select is((select is_private from public.profiles where id = '00000000-0000-0000-0000-00000000000b'),
  true, 'profiles are private by default');
select is((select story_seen_at from public.profiles where id = '00000000-0000-0000-0000-00000000000b'),
  null, 'a new user has not seen the story');
select is((select tour_done_at from public.profiles where id = '00000000-0000-0000-0000-00000000000b'),
  null, 'a new user has not done the tour');
select is((select closed_at from public.profiles where id = '00000000-0000-0000-0000-00000000000b'),
  null, 'a new account is not closed');

-- Bad metadata falls back to defaults instead of failing the sign-up
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000000c', 'cy@example.com',
   '{"full_name": "   ", "language": "fr", "time_zone": "Mars/Olympus"}');
select is((select row(display_name, language, time_zone)::text from public.profiles
  where id = '00000000-0000-0000-0000-00000000000c'),
  row(null::text, 'he', 'UTC')::text, 'invalid metadata falls back to defaults');

-- Only the owner sees her profile
set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-00000000000a", "role": "authenticated"}';
select results_eq('select id from public.profiles',
  $$values ('00000000-0000-0000-0000-00000000000a'::uuid)$$, 'a user sees only her own profile');

-- The owner edits her own profile
select lives_ok($$update public.profiles set display_name = 'Ana', username = 'ana.levi_1', theme = 'dark',
  is_private = false, pending_time_zone = 'Europe/London', story_seen_at = now(), tour_done_at = now()
  where id = '00000000-0000-0000-0000-00000000000a'$$, 'the owner can edit her profile');
select is((select username from public.profiles), 'ana.levi_1', 'the edit is saved');
select isnt((select story_seen_at from public.profiles), null, 'the owner marks the story as seen');
select isnt((select tour_done_at from public.profiles), null, 'the owner marks the tour as done');

-- Columns the owner may not touch
select throws_ok($$update public.profiles set closed_at = now()
  where id = '00000000-0000-0000-0000-00000000000a'$$, '42501', null, 'closing an account is not a direct edit');
select throws_ok($$update public.profiles set id = '00000000-0000-0000-0000-00000000000d'
  where id = '00000000-0000-0000-0000-00000000000a'$$, '42501', null, 'the profile id cannot change');
select throws_ok($$insert into public.profiles (id) values ('00000000-0000-0000-0000-00000000000d')$$,
  '42501', null, 'profiles are not inserted by users');
select throws_ok($$delete from public.profiles where id = '00000000-0000-0000-0000-00000000000a'$$,
  '42501', null, 'profiles are not deleted by users');

-- Username rules (#30): English letters, digits, dot and underscore, 3 to 20, lowercase only,
-- starts and ends with a letter or digit, no two dots in a row, not a reserved name
select throws_ok($$update public.profiles set username = 'Ana' where id = '00000000-0000-0000-0000-00000000000a'$$,
  '23514', null, 'username with capitals is rejected (the site lowercases it)');
select throws_ok($$update public.profiles set username = 'ab' where id = '00000000-0000-0000-0000-00000000000a'$$,
  '23514', null, 'username shorter than 3 is rejected');
select throws_ok($$update public.profiles set username = 'abcdefghijklmnopqrstu' where id = '00000000-0000-0000-0000-00000000000a'$$,
  '23514', null, 'username longer than 20 is rejected');
select throws_ok($$update public.profiles set username = 'אנה' where id = '00000000-0000-0000-0000-00000000000a'$$,
  '23514', null, 'username in Hebrew is rejected');
select throws_ok($$update public.profiles set username = 'ana levi' where id = '00000000-0000-0000-0000-00000000000a'$$,
  '23514', null, 'username with a space is rejected');
select throws_ok($$update public.profiles set username = '.ana' where id = '00000000-0000-0000-0000-00000000000a'$$,
  '23514', null, 'username starting with a dot is rejected');
select throws_ok($$update public.profiles set username = 'ana.' where id = '00000000-0000-0000-0000-00000000000a'$$,
  '23514', null, 'username ending with a dot is rejected');
select throws_ok($$update public.profiles set username = '_ana' where id = '00000000-0000-0000-0000-00000000000a'$$,
  '23514', null, 'username starting with an underscore is rejected');
select throws_ok($$update public.profiles set username = 'ana_' where id = '00000000-0000-0000-0000-00000000000a'$$,
  '23514', null, 'username ending with an underscore is rejected');
select throws_ok($$update public.profiles set username = 'ana..levi' where id = '00000000-0000-0000-0000-00000000000a'$$,
  '23514', null, 'username with two dots in a row is rejected');
select throws_ok($$update public.profiles set username = 'admin' where id = '00000000-0000-0000-0000-00000000000a'$$,
  '23514', null, 'a reserved username is rejected');
select throws_ok($$update public.profiles set username = 'twelve' where id = '00000000-0000-0000-0000-00000000000a'$$,
  '23514', null, 'the product name is reserved');

-- Other value rules
select throws_ok($$update public.profiles set language = 'fr' where id = '00000000-0000-0000-0000-00000000000a'$$,
  '23514', null, 'only Hebrew and English');
select throws_ok($$update public.profiles set theme = 'blue' where id = '00000000-0000-0000-0000-00000000000a'$$,
  '23514', null, 'only system, light or dark');
select throws_ok($$update public.profiles set pending_time_zone = 'Mars/Olympus' where id = '00000000-0000-0000-0000-00000000000a'$$,
  '23514', null, 'unknown time zones are rejected');

-- Usernames are unique
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-00000000000b", "role": "authenticated"}';
select throws_ok($$update public.profiles set username = 'ana.levi_1' where id = '00000000-0000-0000-0000-00000000000b'$$,
  '23505', null, 'a username that is taken is rejected');

-- Availability check (#30): answers only true or false, for signed-in users
select is(public.username_available('ana.levi_1'), false, 'a taken username is not available');
select is(public.username_available('ana.levi_2'), true, 'a free username is available');
select is(public.username_available('Ana.levi_2'), false, 'a username with capitals is not available');
select is(public.username_available('.ana'), false, 'a username that breaks the rules is not available');
select is(public.username_available('support'), false, 'a reserved username is not available');
select is(public.username_available(null), false, 'an empty username is not available');
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-00000000000a", "role": "authenticated"}';
select is(public.username_available('ana.levi_1'), true, 'a user''s own username counts as available to her');
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-00000000000b", "role": "authenticated"}';

-- Editing someone else's profile changes nothing
update public.profiles set display_name = 'hacked' where id = '00000000-0000-0000-0000-00000000000a';
reset role;
select is((select display_name from public.profiles where id = '00000000-0000-0000-0000-00000000000a'),
  'Ana', 'a user cannot edit another profile');

-- Signed-out visitors have no access at all
set local role anon;
select throws_ok('select * from public.profiles', '42501', null, 'signed-out visitors cannot read profiles');
select throws_ok($$select public.username_available('ana.levi_2')$$, '42501', null,
  'signed-out visitors cannot check usernames');

select * from finish();
rollback;
