-- The admin screen (#123, decisions of 18.12): suggestions are published, rejected or merged; library
-- skills are edited or hidden; feedback is marked handled; a new suggestion rings every admin's bell.
begin;
create extension if not exists pgtap with schema extensions;
select plan(19);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'ana@example.com'),
  ('00000000-0000-0000-0000-00000000000b', 'ben@example.com'),
  ('00000000-0000-0000-0000-00000000000c', 'admin@example.com'),
  ('00000000-0000-0000-0000-00000000000d', 'admin2@example.com');
insert into public.admins (user_id) values
  ('00000000-0000-0000-0000-00000000000c'), ('00000000-0000-0000-0000-00000000000d');

-- Ana suggests a skill and picks it; the admins hear about it at once.
set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-00000000000a", "role": "authenticated"}';
insert into public.skills (category_id, name_he, status, suggested_by)
  values ((select id from public.skill_categories where code = 'music'), 'יוקללה', 'pending',
    '00000000-0000-0000-0000-00000000000a');
insert into public.skills (category_id, name_en, status, suggested_by)
  values ((select id from public.skill_categories where code = 'strength'), 'Hand stand', 'pending',
    '00000000-0000-0000-0000-00000000000a');
insert into public.journeys (user_id) values ('00000000-0000-0000-0000-00000000000a');
update public.stations set skill_id = (select id from public.skills where name_he = 'יוקללה')
  where month_index = 1;
update public.stations set skill_id = (select id from public.skills where name_en = 'Hand stand')
  where month_index = 2;
update public.stations set skill_id = (select id from public.skills where code = 'running')
  where month_index = 3;
reset role;

select is((select count(*)::int from public.notifications
    where type = 'skill_suggested' and params->>'name' = 'יוקללה'),
  2, 'a new suggestion adds a bell notification for every admin');
select is((select count(*)::int from public.notifications
    where user_id = '00000000-0000-0000-0000-00000000000a'),
  0, 'the suggester herself gets none');

-- A user cannot do an admin's work.
set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-00000000000a", "role": "authenticated"}';
update public.skills set status = 'rejected' where name_he = 'יוקללה';
select is((select status from public.skills where name_he = 'יוקללה'), 'pending',
  'a user cannot reject or publish her suggestion');

-- An admin publishes a suggestion once both languages and the default goal are filled in.
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-00000000000c", "role": "authenticated"}';
select throws_ok($$update public.skills set status = 'published' where name_he = 'יוקללה'$$,
  '23514', null, 'publishing is blocked until both languages exist (rule 9)');
select lives_ok($$update public.skills set name_en = 'Ukulele', description_he = 'לנגן שיר שלם',
    description_en = 'Play a whole song', default_metric_type = 'done', is_light = true,
    status = 'published'
  where name_he = 'יוקללה'$$,
  'an admin fills in the missing language and publishes');

-- Merging.
select throws_ok($$update public.skills set status = 'merged' where name_en = 'Hand stand'$$,
  '23514', null, 'a merged suggestion names the skill it was merged with');
select throws_ok($$update public.skills set status = 'merged',
    merged_into = (select id from public.skills where name_he = 'יוקללה' and false)
  where name_en = 'Hand stand'$$,
  '23514', null, 'merged_into is required');
insert into public.skills (category_id, name_en, status, suggested_by)
  values ((select id from public.skill_categories where code = 'music'), 'Kazoo', 'pending',
    '00000000-0000-0000-0000-00000000000c');
select throws_ok($$update public.skills set status = 'merged',
    merged_into = (select id from public.skills where name_en = 'Kazoo')
  where name_en = 'Hand stand'$$,
  '23514', 'A suggestion is merged only with a published skill', 'it merges only with a published skill');
select lives_ok($$update public.skills set status = 'merged',
    merged_into = (select id from public.skills where code = 'handstand')
  where name_en = 'Hand stand'$$,
  'an admin merges a suggestion with a library skill');
select is((select count(*)::int from public.notifications
    where user_id = '00000000-0000-0000-0000-00000000000c' and params->>'name' = 'Kazoo'),
  0, 'an admin is not told of her own suggestion');

-- Editing and hiding a library skill.
select lives_ok($$update public.skills set description_en = 'Run 5 km without stopping' where code = 'running'$$,
  'an admin edits a library skill');
select lives_ok($$update public.skills set status = 'hidden' where code = 'running'$$,
  'an admin hides a library skill');
select throws_ok($$delete from public.skills where code = 'running'$$,
  '42501', null, 'a skill is never deleted');

-- Whoever chose a skill still sees it, whatever happened to it.
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-00000000000a", "role": "authenticated"}';
select is((select count(*)::int from public.skills where code = 'running' or name_en = 'Hand stand'),
  2, 'a user still reads the hidden and merged skills her journey uses');
select is((select skill_id from public.stations where month_index = 2),
  (select id from public.skills where name_en = 'Hand stand'),
  'merging does not change her goal');
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-00000000000b", "role": "authenticated"}';
select is_empty($$select * from public.skills where code = 'running'$$,
  'a hidden skill is not offered to anyone else');

-- Feedback.
reset role;
insert into public.feedback (user_id, kind, message, language)
  values ('00000000-0000-0000-0000-00000000000b', 'idea', 'More music skills', 'en');
set local role authenticated;
update public.feedback set handled_at = now();
reset role;
select is((select handled_at from public.feedback), null, 'a user cannot mark feedback handled');
set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-00000000000d", "role": "authenticated"}';
select lives_ok($$update public.feedback set handled_at = now()$$, 'an admin marks feedback handled');
select throws_ok($$update public.feedback set message = 'Changed'$$,
  '42501', null, 'an admin cannot change what the user wrote');

select * from finish();
rollback;
