-- The account emails (#122, second step; decisions of 17.12, Odelya): closing, restoring and the
-- final deletion each send one email, in the user's language.
--
-- - The database calls the Edge Function account-email itself (pg_net), so the email of the final
--   deletion, which only the hourly job knows about, goes the same way as the other two. Phone
--   notifications (#73) will use the same path.
-- - The function's address and a shared secret live in Vault (account_email_url and
--   account_email_secret), set by hand on each project, never in the repo. Without them nothing is
--   sent (local development and tests).
-- - pg_net sends after the transaction commits, so an email never goes out for a change that was
--   rolled back. The deletion email carries the address, so it still arrives after the user is gone.

create extension if not exists pg_net with schema extensions;

-- Queues one account email. kind: closed, restored or deleted.
create or replace function private.send_account_email(uid uuid, kind text, delete_on timestamptz default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  target text;
  secret text;
  address text;
  lang text;
  zone text;
begin
  select decrypted_secret into target from vault.decrypted_secrets where name = 'account_email_url';
  select decrypted_secret into secret from vault.decrypted_secrets where name = 'account_email_secret';
  if target is null or secret is null then
    return;
  end if;

  select u.email, p.language, p.time_zone into address, lang, zone
  from auth.users u
  join public.profiles p on p.id = u.id
  where u.id = uid;
  if address is null then
    return;
  end if;

  perform net.http_post(
    url := target,
    body := jsonb_build_object(
      'kind', kind,
      'email', address,
      'language', lang,
      'timeZone', zone,
      'deleteOn', delete_on
    ),
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-twelve-secret', secret)
  );
end;
$$;

revoke all on function private.send_account_email(uuid, text, timestamptz) from public;

-- As in 20261217090000_account_deletion.sql, plus the email when the account is newly closed.
create or replace function public.close_account()
returns timestamptz
language plpgsql
security definer
set search_path = ''
as $$
declare
  was timestamptz;
  closed timestamptz;
begin
  if auth.uid() is null then
    raise exception 'Not signed in' using errcode = 'insufficient_privilege';
  end if;
  select closed_at into was from public.profiles where id = auth.uid();
  update public.profiles
  set closed_at = coalesce(closed_at, public.app_now())
  where id = auth.uid()
  returning closed_at into closed;
  if was is null and closed is not null then
    perform private.send_account_email(auth.uid(), 'closed', private.deletion_due(closed));
  end if;
  return private.deletion_due(closed);
end;
$$;

-- As before, plus the email when it was restored.
create or replace function public.restore_account()
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Not signed in' using errcode = 'insufficient_privilege';
  end if;
  update public.profiles
  set closed_at = null
  where id = auth.uid()
    and closed_at is not null
    and public.app_now() < private.deletion_due(closed_at);
  if found then
    perform private.send_account_email(auth.uid(), 'restored');
    return true;
  end if;
  return false;
end;
$$;

-- As before, one account at a time, so each gets its email before it is deleted.
create or replace function private.delete_closed_accounts()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  gone integer := 0;
  due record;
begin
  for due in
    select p.id
    from public.profiles p
    where p.closed_at is not null
      and public.app_now() >= private.deletion_due(p.closed_at)
  loop
    perform private.send_account_email(due.id, 'deleted');
    delete from auth.users where id = due.id;
    gone := gone + 1;
  end loop;
  return gone;
end;
$$;

revoke all on function private.delete_closed_accounts() from public;
revoke execute on function public.close_account() from public, anon;
revoke execute on function public.restore_account() from public, anon;
grant execute on function public.close_account() to authenticated;
grant execute on function public.restore_account() to authenticated;
