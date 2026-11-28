-- Skill categories: seeded by the migration, read by signed-in users, changed only by migrations.
begin;
create extension if not exists pgtap with schema extensions;
select plan(9);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'admin@example.com'),
  ('00000000-0000-0000-0000-00000000000b', 'user@example.com');
insert into public.admins (user_id) values ('00000000-0000-0000-0000-00000000000a');

select has_table('public', 'skill_categories', 'skill_categories table exists');
select is(
  (select relrowsecurity from pg_class where oid = 'public.skill_categories'::regclass),
  true, 'RLS is enabled on skill_categories');
select results_eq('select code from public.skill_categories order by sort_order',
  $$values ('strength'), ('outdoor_sports'), ('languages'), ('music'), ('art_crafts'),
    ('cooking'), ('brain'), ('coding'), ('habits')$$,
  'the 9 categories are seeded in display order');
select is_empty($$select code from public.skill_categories where name_he is null or name_en is null$$,
  'every category has a name in Hebrew and English');

-- A regular user
set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-00000000000b", "role": "authenticated"}';
select is((select count(*) from public.skill_categories), 9::bigint, 'a user reads all the categories');
select throws_ok($$insert into public.skill_categories (code, name_he, name_en, sort_order) values ('x', 'x', 'x', 10)$$,
  '42501', null, 'a user cannot add a category');
select throws_ok($$update public.skill_categories set name_en = 'x'$$,
  '42501', null, 'a user cannot change a category');

-- An admin: categories change only through migrations
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-00000000000a", "role": "authenticated"}';
select throws_ok($$insert into public.skill_categories (code, name_he, name_en, sort_order) values ('x', 'x', 'x', 10)$$,
  '42501', null, 'an admin cannot add a category from the app either');

-- Signed-out visitors
set local role anon;
select throws_ok('select * from public.skill_categories', '42501', null, 'signed-out visitors cannot read categories');

select * from finish();
rollback;
