-- Weekly check-ins (issue #67). Decisions of 16.11: a week runs Sunday to Saturday in the user's
-- time zone; one check-in per week, open from its Thursday to the end of its Saturday (22.11, #86); a feeling from
-- 1 to 5 and two optional short notes that only the user sees. Sessions and hours come from the logs.
begin;
create extension if not exists pgtap with schema extensions;
select plan(12);

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000000a', 'ana@example.com', '{"time_zone": "UTC"}'),
  ('00000000-0000-0000-0000-00000000000b', 'ben@example.com', '{"time_zone": "UTC"}');
insert into private.environment (name) values ('staging');
do $$ begin perform private.set_test_clock('2027-01-15 12:00+00'); end $$;

select has_table('public', 'weekly_checkins', 'weekly_checkins exists');

set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-00000000000a", "role": "authenticated"}';
insert into public.journeys default values;

-- The week of Sunday Feb 7, 2027. On Wednesday Feb 10 it is not open yet.
reset role;
do $$ begin perform private.set_test_clock('2027-02-10 23:00+00'); end $$;
set local role authenticated;
select throws_ok($$insert into public.weekly_checkins (week_starts_on, feeling) values ('2027-02-07', 4)$$,
  '23514', null, 'a check-in opens on the week''s Thursday');

reset role;
do $$ begin perform private.set_test_clock('2027-02-11 06:00+00'); end $$;
set local role authenticated;
select throws_ok($$insert into public.weekly_checkins (week_starts_on, feeling) values ('2027-02-08', 4)$$,
  '23514', null, 'a week starts on Sunday');
select throws_ok($$insert into public.weekly_checkins (week_starts_on, feeling) values ('2027-02-07', 6)$$,
  '23514', null, 'the feeling is 1 to 5');
select lives_ok($$insert into public.weekly_checkins (week_starts_on, feeling, helped)
    values ('2027-02-07', 4, 'Practising in the morning')$$, 'on Thursday morning it opens');
select is((select journey_id is not null from public.weekly_checkins), true, 'it belongs to the journey');
select throws_ok($$insert into public.weekly_checkins (week_starts_on, feeling) values ('2027-02-07', 3)$$,
  '23505', null, 'one check-in per week');

reset role;
do $$ begin perform private.set_test_clock('2027-02-13 23:30+00'); end $$;
set local role authenticated;
select lives_ok($$update public.weekly_checkins set feeling = 5$$, 'it can change until Saturday night');

reset role;
do $$ begin perform private.set_test_clock('2027-02-14 00:30+00'); end $$;
set local role authenticated;
select throws_ok($$update public.weekly_checkins set feeling = 2$$,
  'P0001', 'This week''s check-in is closed', 'and is closed from Sunday');

-- A week before the journey
reset role;
do $$ begin perform private.set_test_clock('2027-01-28 12:00+00'); end $$;
set local role authenticated;
select throws_ok($$insert into public.weekly_checkins (week_starts_on, feeling) values ('2027-01-24', 4)$$,
  '23514', null, 'no check-in for a week outside the journey');

-- Someone else
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-00000000000b", "role": "authenticated"}';
select is((select count(*)::int from public.weekly_checkins), 0, 'a user sees only her own check-ins');
select is_empty($$update public.weekly_checkins set feeling = 1 returning id$$,
  'and cannot change someone else''s');

select * from finish();
rollback;
