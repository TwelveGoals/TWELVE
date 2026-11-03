-- Skills: the seeded library, the goal defaults, the publishing rule (product rule 9) and who sees what.
begin;
create extension if not exists pgtap with schema extensions;
select plan(22);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'admin@example.com'),
  ('00000000-0000-0000-0000-00000000000b', 'ben@example.com'),
  ('00000000-0000-0000-0000-00000000000c', 'dana@example.com');
insert into public.admins (user_id) values ('00000000-0000-0000-0000-00000000000a');

select has_table('public', 'skills', 'skills table exists');
select is(
  (select relrowsecurity from pg_class where oid = 'public.skills'::regclass),
  true, 'RLS is enabled on skills');

-- The seeded library
select is((select count(*) from public.skills where status = 'published'), 34::bigint,
  '34 skills are published: 30 from the demo and 4 more light challenges');
select results_eq('select code from public.skills where is_light order by code',
  $$values ('journal'), ('meditation'), ('reading'), ('stretching'), ('walking')$$,
  'the 5 light challenges are tagged');
select is_empty($$select c.code from public.skill_categories c
  where not exists (select 1 from public.skills s where s.category_id = c.id)$$,
  'every category has skills');

-- Goal defaults and texts
select throws_ok($$insert into public.skills (category_id, name_en, default_metric_type, default_target)
  values ((select id from public.skill_categories where code = 'cooking'), 'x', 'done', 1)$$,
  '23514', null, 'done or not has no target');
select throws_ok($$insert into public.skills (category_id, name_en, default_metric_type)
  values ((select id from public.skill_categories where code = 'brain'), 'x', 'time')$$,
  '23514', null, 'a measured skill needs a target and a unit');
select throws_ok($$insert into public.skills (category_id, name_en, default_metric_type, default_target, default_unit_id)
  values ((select id from public.skill_categories where code = 'brain'), 'x', 'time', 10,
    (select id from public.units where metric_type = 'duration' and code = 'seconds'))$$,
  '23503', null, 'the unit belongs to the skill''s metric type');
select throws_ok($$insert into public.skills (category_id, default_metric_type)
  values ((select id from public.skill_categories where code = 'cooking'), 'done')$$,
  '23514', null, 'a skill has a name in at least one language');
select throws_ok($$insert into public.skills (category_id, name_he, name_en, default_metric_type)
  values ((select id from public.skill_categories where code = 'cooking'), '  ', 'x', 'done')$$,
  '23514', null, 'a blank name is not a name');
select throws_ok($$insert into public.skills (category_id, name_he, name_en, description_he, status, default_metric_type)
  values ((select id from public.skill_categories where code = 'cooking'), 'x', 'x', 'x', 'published', 'done')$$,
  '23514', null, 'publishing needs the name and description in both languages');

-- Two pending suggestions, one from each user
insert into public.skills (category_id, name_he, default_metric_type, suggested_by) values
  ((select id from public.skill_categories where code = 'cooking'), 'כבישה', 'done', '00000000-0000-0000-0000-00000000000b'),
  ((select id from public.skill_categories where code = 'cooking'), 'עוגיות', 'done', '00000000-0000-0000-0000-00000000000c');

-- A regular user
set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-00000000000b", "role": "authenticated"}';
select is((select count(*) from public.skills), 35::bigint, 'a user sees the published skills and her own suggestion');
select is_empty($$select name_he from public.skills where suggested_by = '00000000-0000-0000-0000-00000000000c'$$,
  'a user does not see someone else''s suggestion');
select throws_ok($$insert into public.skills (category_id, name_en, default_metric_type)
  values ((select id from public.skill_categories where code = 'cooking'), 'x', 'done')$$,
  '42501', null, 'a user cannot add to the library');
select lives_ok($$update public.skills set name_en = 'Changed' where code = 'handstand'$$,
  'a user''s update runs');
select is((select name_en from public.skills where code = 'handstand'), 'Handstand',
  'but changes nothing');
select throws_ok($$delete from public.skills where code = 'handstand'$$,
  '42501', null, 'a user cannot delete a skill');

-- An admin
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-00000000000a", "role": "authenticated"}';
select is((select count(*) from public.skills), 36::bigint, 'an admin sees every suggestion');
select lives_ok($$insert into public.skills (code, category_id, name_he, description_he, default_metric_type)
  values ('pickling', (select id from public.skill_categories where code = 'cooking'), 'כבישה', 'להכין חמוצים', 'done')$$,
  'an admin adds a skill in one language, pending');
select throws_ok($$update public.skills set status = 'published' where code = 'pickling'$$,
  '23514', null, 'it cannot be published while the English is missing');
select lives_ok($$update public.skills set name_en = 'Pickling', description_en = 'Make pickles', status = 'published'
  where code = 'pickling'$$,
  'with both languages it is published');

-- Signed-out visitors
set local role anon;
select throws_ok('select * from public.skills', '42501', null, 'signed-out visitors cannot read skills');

select * from finish();
rollback;
