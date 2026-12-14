-- How the app addresses the user in Hebrew (#95): feminine, masculine or neutral (null, the
-- default); the user sets her own, and no one else's.
begin;
create extension if not exists pgtap with schema extensions;
select plan(6);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'ana@example.com'),
  ('00000000-0000-0000-0000-00000000000b', 'ben@example.com');

select has_column('public', 'profiles', 'addressed_as', 'profiles have a form of address');
select is((select addressed_as from public.profiles where id = '00000000-0000-0000-0000-00000000000a'),
  null, 'neutral until chosen');

set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-00000000000a", "role": "authenticated"}';
update public.profiles set addressed_as = 'female' where id = '00000000-0000-0000-0000-00000000000a';
select is((select addressed_as from public.profiles where id = '00000000-0000-0000-0000-00000000000a'),
  'female', 'she sets her own');
select throws_ok($$update public.profiles set addressed_as = 'other'
    where id = '00000000-0000-0000-0000-00000000000a'$$,
  '23514', null, 'only feminine, masculine or neutral');
update public.profiles set addressed_as = null where id = '00000000-0000-0000-0000-00000000000a';
select is((select addressed_as from public.profiles where id = '00000000-0000-0000-0000-00000000000a'),
  null, 'and can go back to neutral');
update public.profiles set addressed_as = 'male' where id = '00000000-0000-0000-0000-00000000000b';
reset role;
select is((select addressed_as from public.profiles where id = '00000000-0000-0000-0000-00000000000b'),
  null, 'no one sets another user''s');

select * from finish();
rollback;
