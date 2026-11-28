-- Feedback to the developers (issue #91): a user writes her own, up to 5 a day; only admins read it.
begin;
create extension if not exists pgtap with schema extensions;
select plan(14);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'ana@example.com'),
  ('00000000-0000-0000-0000-00000000000b', 'ben@example.com'),
  ('00000000-0000-0000-0000-00000000000c', 'admin@example.com');
insert into public.admins (user_id) values ('00000000-0000-0000-0000-00000000000c');
insert into private.environment (name) values ('staging');
do $$ begin perform private.set_test_clock('2027-01-15 12:00+00'); end $$;

select has_table('public', 'feedback', 'feedback exists');
select is((select relrowsecurity from pg_class where oid = 'public.feedback'::regclass),
  true, 'RLS is enabled on feedback');

set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-00000000000a", "role": "authenticated"}';

select lives_ok($$insert into public.feedback (kind, message, route, language)
    values ('bug', 'The ring is upside down', '/home', 'en')$$, 'a user sends feedback');
select throws_ok($$insert into public.feedback (kind, message, language) values ('praise', 'Hi', 'en')$$,
  '23514', null, 'the kind is bug, idea or other');
select throws_ok($$insert into public.feedback (kind, message, language) values ('idea', '   ', 'en')$$,
  '23514', null, 'the message is not empty');
select throws_ok(format($$insert into public.feedback (kind, message, language) values ('idea', %L, 'he')$$,
    repeat('א', 1001)),
  '23514', null, 'the message is up to 1000 characters');
select throws_ok($$insert into public.feedback (kind, message, language) values ('idea', 'Hi', 'fr')$$,
  '23514', null, 'the language is Hebrew or English');
select throws_ok($$insert into public.feedback (user_id, kind, message, language)
    values ('00000000-0000-0000-0000-00000000000b', 'idea', 'Hi', 'en')$$,
  '42501', null, 'a user cannot send feedback in someone else''s name');
select is_empty('select * from public.feedback', 'a user does not read feedback back');

-- The limit: 5 in 24 hours.
select lives_ok($$insert into public.feedback (kind, message, language)
    select 'idea', 'Idea ' || n, 'en' from generate_series(1, 4) n$$, 'four more the same day');
select throws_ok($$insert into public.feedback (kind, message, language) values ('other', 'Sixth', 'en')$$,
  '23514', 'Too much feedback today', 'the sixth in a day is refused');

reset role;
do $$ begin perform private.set_test_clock('2027-01-16 12:01+00'); end $$;
set local role authenticated;
select lives_ok($$insert into public.feedback (kind, message, language) values ('other', 'Next day', 'en')$$,
  'a day later it is open again');

-- An admin reads everything; a user cannot change or delete.
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-00000000000c", "role": "authenticated"}';
select is((select count(*)::int from public.feedback), 6, 'an admin reads all feedback');
select throws_ok($$delete from public.feedback$$, '42501', null, 'feedback is not deleted from the app');

select * from finish();
rollback;
