-- The account emails (#122, second step): closing, restoring and the final deletion each queue one
-- call to the account-email function (pg_net), with the secret from Vault, and only when Vault has
-- the function's address and secret.
begin;
create extension if not exists pgtap with schema extensions;
select plan(10);

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000000a', 'ana@example.com', '{"time_zone": "Asia/Jerusalem"}');
update public.profiles set language = 'en' where id = '00000000-0000-0000-0000-00000000000a';
insert into private.environment (name) values ('staging');
do $$ begin perform private.set_test_clock('2027-01-15 12:00+00'); end $$;

create or replace function pg_temp.calls() returns setof jsonb language sql as $$
  select convert_from(body, 'UTF8')::jsonb from net.http_request_queue order by id;
$$;

-- Without Vault's address and secret, nothing is sent.
set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-00000000000a", "role": "authenticated"}';
select lives_ok($$select public.close_account()$$, 'closing works without the email settings');
select is((select count(*)::int from net.http_request_queue), 0, 'and sends nothing');
select is(public.restore_account(), true, 'restoring too');
reset role;

-- With them, each step queues one email.
do $$ begin
  perform vault.create_secret('http://functions.invalid/account-email', 'account_email_url');
  perform vault.create_secret('test-secret', 'account_email_secret');
end $$;

set local role authenticated;
select is(public.close_account(), '2027-01-29 12:00+00'::timestamptz, 'Ana closes her account');
do $$ begin perform public.close_account(); end $$;
reset role;
select results_eq($$select * from pg_temp.calls()$$,
  $$values ('{"kind": "closed", "email": "ana@example.com", "language": "en",
              "timeZone": "Asia/Jerusalem", "deleteOn": "2027-01-29T12:00:00+00:00"}'::jsonb)$$,
  'one email for closing, with the date, her language and time zone, even when closed twice');
select is((select url from net.http_request_queue limit 1), 'http://functions.invalid/account-email',
  'to the function''s address');
select is((select headers->>'x-twelve-secret' from net.http_request_queue limit 1), 'test-secret',
  'with the shared secret');

set local role authenticated;
do $$ begin perform public.restore_account(); end $$;
reset role;
select is((select count(*)::int from pg_temp.calls() c where c->>'kind' = 'restored'), 1,
  'one email for restoring');

-- Closed again on 1 February, deleted by the job on the 15th: the email still has her address.
do $$ begin perform private.set_test_clock('2027-02-01 09:00+00'); end $$;
set local role authenticated;
do $$ begin perform public.close_account(); end $$;
reset role;
do $$ begin perform private.set_test_clock('2027-02-15 09:00+00'); end $$;
select is(private.delete_closed_accounts(), 1, 'the job deletes the account');
select results_eq(
  $$select c->>'kind', c->>'email' from pg_temp.calls() c$$,
  $$values ('closed', 'ana@example.com'), ('restored', 'ana@example.com'),
           ('closed', 'ana@example.com'), ('deleted', 'ana@example.com')$$,
  'and its last email goes out with her address');

select * from finish();
rollback;
