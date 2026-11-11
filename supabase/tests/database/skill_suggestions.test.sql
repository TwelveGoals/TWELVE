-- "Your own challenge" (rule 9, decisions of 10.11): a user suggests a skill and continues at once.
-- The suggestion is pending, in her name, seen only by her and the admins, until an admin publishes it.
begin;
create extension if not exists pgtap with schema extensions;
select plan(10);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'ana@example.com'),
  ('00000000-0000-0000-0000-00000000000b', 'ben@example.com');

set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-00000000000a", "role": "authenticated"}';

select lives_ok($$insert into public.skills (category_id, name_he, status, suggested_by)
  values ((select id from public.skill_categories where code = 'music'), 'יוקללה', 'pending',
    '00000000-0000-0000-0000-00000000000a')$$,
  'a user suggests a skill with a name in her language and a category');
select is((select default_metric_type from public.skills where name_he = 'יוקללה'), null,
  'the metric is chosen later, in the goal step');
select lives_ok($$insert into public.journeys (user_id) values ('00000000-0000-0000-0000-00000000000a')$$,
  'she starts a journey');
select lives_ok($$update public.stations set skill_id = (select id from public.skills where name_he = 'יוקללה')
  where month_index = 1$$,
  'and picks her suggestion for the first month');

select throws_ok($$insert into public.skills (category_id, name_en, status, suggested_by)
  values ((select id from public.skill_categories where code = 'music'), 'Banjo', 'published',
    '00000000-0000-0000-0000-00000000000a')$$,
  '42501', null, 'a user cannot publish her suggestion');
select throws_ok($$insert into public.skills (category_id, name_en, status, suggested_by)
  values ((select id from public.skill_categories where code = 'music'), 'Banjo', 'pending',
    '00000000-0000-0000-0000-00000000000b')$$,
  '42501', null, 'a user cannot suggest in someone else''s name');
select throws_ok($$insert into public.skills (code, category_id, name_en, status, suggested_by)
  values ('banjo', (select id from public.skill_categories where code = 'music'), 'Banjo', 'pending',
    '00000000-0000-0000-0000-00000000000a')$$,
  '42501', null, 'a library code is given only by admins');
select throws_ok($$insert into public.skills (category_id, name_en, status, suggested_by, is_light)
  values ((select id from public.skill_categories where code = 'music'), 'Banjo', 'pending',
    '00000000-0000-0000-0000-00000000000a', true)$$,
  '42501', null, 'only admins tag light challenges');

set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-00000000000b", "role": "authenticated"}';
select is_empty($$select * from public.skills where name_he = 'יוקללה'$$,
  'another user does not see the suggestion');

reset role;
select throws_ok($$insert into public.skills (category_id, name_he, name_en, description_he, description_en, status)
  values ((select id from public.skill_categories where code = 'music'), 'x', 'x', 'x', 'x', 'published')$$,
  '23514', null, 'a published skill needs a default metric');

select * from finish();
rollback;
