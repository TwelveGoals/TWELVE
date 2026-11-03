-- Units: one row per unit of each metric type (DECISIONS.md section 3), changed only by migrations.
begin;
create extension if not exists pgtap with schema extensions;
select plan(8);

insert into auth.users (id, email) values ('00000000-0000-0000-0000-00000000000b', 'user@example.com');

select has_table('public', 'units', 'units table exists');
select is(
  (select relrowsecurity from pg_class where oid = 'public.units'::regclass),
  true, 'RLS is enabled on units');
select results_eq('select metric_type, count(*)::int from public.units group by metric_type order by metric_type',
  $$values ('count', 5), ('distance', 2), ('duration', 2), ('pace', 3), ('score', 2), ('streak', 2),
    ('time', 3), ('weight', 1)$$,
  'every metric type has its units, and done or not has none');
select results_eq('select distinct metric_type from public.units where lower_is_harder',
  $$values ('time')$$, 'only time is better when lower');
select throws_ok($$insert into public.units (metric_type, code, name_he, name_en) values ('done', 'x', 'x', 'x')$$,
  '23514', null, 'done or not has no units');

-- A regular user
set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-00000000000b", "role": "authenticated"}';
select is((select count(*) from public.units), 20::bigint, 'a user reads all the units');
select throws_ok($$insert into public.units (metric_type, code, name_he, name_en) values ('count', 'x', 'x', 'x')$$,
  '42501', null, 'a user cannot add a unit');

-- Signed-out visitors
set local role anon;
select throws_ok('select * from public.units', '42501', null, 'signed-out visitors cannot read units');

select * from finish();
rollback;
