-- Admins: a separate table that users cannot write to.
begin;
create extension if not exists pgtap with schema extensions;
select plan(9);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'admin@example.com'),
  ('00000000-0000-0000-0000-00000000000b', 'user@example.com');
insert into public.admins (user_id) values ('00000000-0000-0000-0000-00000000000a');

select has_table('public', 'admins', 'admins table exists');
select is(
  (select relrowsecurity from pg_class where oid = 'public.admins'::regclass),
  true, 'RLS is enabled on admins');

-- A regular user
set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-00000000000b", "role": "authenticated"}';
select is(public.is_admin(), false, 'a regular user is not an admin');
select is_empty('select * from public.admins', 'a regular user does not see the admin list');
select throws_ok($$insert into public.admins (user_id) values ('00000000-0000-0000-0000-00000000000b')$$,
  '42501', null, 'a user cannot make herself an admin');

-- An admin
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-00000000000a", "role": "authenticated"}';
select is(public.is_admin(), true, 'an admin is recognised');
select results_eq('select user_id from public.admins',
  $$values ('00000000-0000-0000-0000-00000000000a'::uuid)$$, 'an admin sees the admin list');
select throws_ok($$delete from public.admins$$, '42501', null, 'admins are not removed from the app');

-- Signed-out visitors
set local role anon;
select throws_ok('select public.is_admin()', '42501', null, 'signed-out visitors cannot call is_admin');

select * from finish();
rollback;
