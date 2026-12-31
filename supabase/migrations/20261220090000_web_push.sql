-- Phone notifications (#73; decisions of 16.11, Miri and Odelya, and of 20.12, Odelya).
--
-- - Every notification always goes to the bell. It also goes to the phone only if the user allowed
--   it on that device and chose its kind. Kinds: reminders (on by default), the weekly check-in, the
--   month summary, and skill suggestions (admins).
-- - One row per device that allowed it (push_subscriptions, the 16th table). A device is one
--   endpoint: if another user signs in on it and allows it, the device moves to her.
-- - A trigger on every new notification calls the Edge Function push (pg_net), as the account
--   emails do, so a notification of the hourly job and one made at once go the same way. The
--   function's address and a shared secret live in Vault (push_url and push_secret), set by hand on
--   each project, never in the repo. Without them nothing is sent (local development and tests).
-- - Devices the push service no longer knows (404 or 410) are deleted when the function reports
--   them (push_results, only for the function's service key).

-- The kinds a user wants on her phone -------------------------------------------

alter table public.profiles
  add column push_types text[] not null default '{reminders}'
  check (push_types <@ array['reminders', 'checkin', 'summary', 'admin']);

comment on column public.profiles.push_types is
  'Which notifications also go to the phone (#73). The bell always gets all of them.';

grant update (push_types) on public.profiles to authenticated;

-- The kind of each notification type.
create or replace function private.push_kind(kind text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when kind in ('empty_month_7', 'empty_month_3', 'empty_month_1', 'log_on_time') then 'reminders'
    when kind = 'checkin_open' then 'checkin'
    when kind = 'month_summary' then 'summary'
    when kind = 'skill_suggested' then 'admin'
  end;
$$;

revoke all on function private.push_kind(text) from public;

-- The devices --------------------------------------------------------------------

create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  endpoint text not null unique
    check (endpoint like 'https://%' and char_length(endpoint) <= 1000),
  p256dh text not null check (char_length(p256dh) between 1 and 200),
  auth text not null check (char_length(auth) between 1 and 100),
  created_at timestamptz not null default now(),
  last_used_at timestamptz
);

comment on table public.push_subscriptions is
  'Devices that allowed phone notifications (#73). Added by save_push_subscription.';

create index push_subscriptions_user_idx on public.push_subscriptions (user_id);

create policy "Users read their own devices"
  on public.push_subscriptions for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users remove their own devices"
  on public.push_subscriptions for delete to authenticated
  using ((select auth.uid()) = user_id);

grant select, delete on public.push_subscriptions to authenticated;

-- At most this many devices per user; the oldest goes first.
create or replace function public.save_push_subscription(sub_endpoint text, sub_p256dh text, sub_auth text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
begin
  if uid is null then
    raise exception 'Not signed in' using errcode = 'insufficient_privilege';
  end if;
  insert into public.push_subscriptions as s (user_id, endpoint, p256dh, auth)
  values (uid, sub_endpoint, sub_p256dh, sub_auth)
  on conflict on constraint push_subscriptions_endpoint_key do update
    set user_id = excluded.user_id,
        p256dh = excluded.p256dh,
        auth = excluded.auth,
        created_at = now(),
        last_used_at = null;
  delete from public.push_subscriptions
  where id in (
    select id from public.push_subscriptions
    where user_id = uid
    order by created_at desc
    offset 10
  );
end;
$$;

revoke execute on function public.save_push_subscription(text, text, text) from public, anon;
grant execute on function public.save_push_subscription(text, text, text) to authenticated;

-- The function reports which devices got it and which are gone.
create or replace function public.push_results(sent text[], gone text[])
returns void
language sql
security definer
set search_path = ''
as $$
  update public.push_subscriptions set last_used_at = now() where endpoint = any(sent);
  delete from public.push_subscriptions where endpoint = any(gone);
$$;

revoke execute on function public.push_results(text[], text[]) from public, anon, authenticated;
grant execute on function public.push_results(text[], text[]) to service_role;

-- Sending ------------------------------------------------------------------------

create or replace function private.push_notification()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  kind text := private.push_kind(new.type);
  target text;
  secret text;
  lang text;
  devices jsonb;
begin
  if kind is null then
    return new;
  end if;
  select decrypted_secret into target from vault.decrypted_secrets where name = 'push_url';
  select decrypted_secret into secret from vault.decrypted_secrets where name = 'push_secret';
  if target is null or secret is null then
    return new;
  end if;

  select p.language into lang
  from public.profiles p
  where p.id = new.user_id and kind = any(p.push_types) and p.closed_at is null;
  if not found then
    return new;
  end if;

  select jsonb_agg(jsonb_build_object('endpoint', s.endpoint, 'p256dh', s.p256dh, 'auth', s.auth))
  into devices
  from public.push_subscriptions s
  where s.user_id = new.user_id;
  if devices is null then
    return new;
  end if;

  perform net.http_post(
    url := target,
    body := jsonb_build_object(
      'type', new.type,
      'params', new.params,
      'language', lang,
      'subscriptions', devices
    ),
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-twelve-secret', secret)
  );
  return new;
end;
$$;

revoke all on function private.push_notification() from public;

create trigger notifications_push
  after insert on public.notifications
  for each row execute function private.push_notification();
