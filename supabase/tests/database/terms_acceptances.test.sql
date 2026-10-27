-- Terms acceptances: written once by the user, never changed.
begin;
create extension if not exists pgtap with schema extensions;
select plan(10);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'ana@example.com'),
  ('00000000-0000-0000-0000-00000000000b', 'ben@example.com');

select has_table('public', 'terms_acceptances', 'terms_acceptances table exists');
select is(
  (select relrowsecurity from pg_class where oid = 'public.terms_acceptances'::regclass),
  true, 'RLS is enabled on terms_acceptances');

set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-00000000000a", "role": "authenticated"}';

select lives_ok($$insert into public.terms_acceptances (terms_version) values ('2026-12')$$,
  'a user records that she accepted the terms');
select results_eq('select user_id, terms_version from public.terms_acceptances',
  $$values ('00000000-0000-0000-0000-00000000000a'::uuid, '2026-12'::text)$$,
  'the acceptance belongs to her and she can read it');
select throws_ok($$insert into public.terms_acceptances (terms_version) values ('2026-12')$$,
  '23505', null, 'the same version is accepted only once');
select throws_ok($$insert into public.terms_acceptances (user_id, terms_version)
  values ('00000000-0000-0000-0000-00000000000b', '2026-12')$$,
  '42501', null, 'a user cannot accept on behalf of someone else');
select throws_ok($$insert into public.terms_acceptances (terms_version, accepted_at) values ('2027-01', '2020-01-01')$$,
  '42501', null, 'the acceptance time is set by the database');
select throws_ok($$update public.terms_acceptances set terms_version = '2027-01'$$,
  '42501', null, 'an acceptance cannot be changed');
select throws_ok($$delete from public.terms_acceptances$$,
  '42501', null, 'an acceptance cannot be deleted');

set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-00000000000b", "role": "authenticated"}';
select is_empty('select * from public.terms_acceptances', 'another user does not see the acceptance');

select * from finish();
rollback;
