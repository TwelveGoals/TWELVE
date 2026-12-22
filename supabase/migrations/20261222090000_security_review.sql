-- Fixes from the security review (#143, 22.12).
--
-- 1. A closed account writes nothing. The app already shows only the restore screen; now the
--    database refuses the writes too (rule 11: closed immediately). Restoring, signing out (which
--    removes the device) and the user's own settings stay open.
-- 2. Skill suggestions: at most 5 a day per user, as with feedback, so admins cannot be flooded.
--    The database sets the dates and leaves a suggestion unmerged, whatever the client sent.
-- 3. Phone notifications: a device address must belong to a known push service, so the push
--    function never posts to an address a user made up.

-- 1. Closed accounts ------------------------------------------------------------------------

-- In `public` so that policies can call it (as is_admin does); it answers only for the caller.
create or replace function public.account_is_open()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p where p.id = (select auth.uid()) and p.closed_at is null
  );
$$;

revoke all on function public.account_is_open() from public, anon;
grant execute on function public.account_is_open() to authenticated;

-- Restrictive policies are added to the existing ones: a write must pass both.
create policy "Closed accounts add no logs" on public.practice_logs
  as restrictive for insert to authenticated with check ((select public.account_is_open()));
create policy "Closed accounts change no logs" on public.practice_logs
  as restrictive for update to authenticated using ((select public.account_is_open()));
create policy "Closed accounts delete no logs" on public.practice_logs
  as restrictive for delete to authenticated using ((select public.account_is_open()));

create policy "Closed accounts set no goals" on public.stations
  as restrictive for update to authenticated using ((select public.account_is_open()));

create policy "Closed accounts start no journey" on public.journeys
  as restrictive for insert to authenticated with check ((select public.account_is_open()));

create policy "Closed accounts add no check-ins" on public.weekly_checkins
  as restrictive for insert to authenticated with check ((select public.account_is_open()));
create policy "Closed accounts change no check-ins" on public.weekly_checkins
  as restrictive for update to authenticated using ((select public.account_is_open()));

create policy "Closed accounts send no feedback" on public.feedback
  as restrictive for insert to authenticated with check ((select public.account_is_open()));
create policy "Closed accounts handle no feedback" on public.feedback
  as restrictive for update to authenticated using ((select public.account_is_open()));

create policy "Closed accounts add no skills" on public.skills
  as restrictive for insert to authenticated with check ((select public.account_is_open()));
create policy "Closed accounts change no skills" on public.skills
  as restrictive for update to authenticated using ((select public.account_is_open()));

create policy "Closed accounts accept no terms" on public.terms_acceptances
  as restrictive for insert to authenticated with check ((select public.account_is_open()));

-- 2. Skill suggestions -----------------------------------------------------------------------

create or replace function private.skills_before_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.created_at := public.app_now();
  new.updated_at := new.created_at;
  if auth.uid() is not null and not public.is_admin() then
    new.merged_into := null;
    if (select count(*) from public.skills s
        where s.suggested_by = new.suggested_by
          and s.created_at > new.created_at - interval '24 hours') >= 5 then
      raise exception 'Too many suggestions today' using errcode = 'check_violation';
    end if;
  end if;
  return new;
end;
$$;

revoke all on function private.skills_before_insert() from public;

create trigger skills_before_insert
  before insert on public.skills
  for each row execute function private.skills_before_insert();

-- 3. Phone notification devices ---------------------------------------------------------------

-- The push services of Chrome and most Chromium browsers (Google), Firefox (Mozilla),
-- Safari (Apple) and Edge (Microsoft).
create or replace function private.is_push_service(endpoint text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select endpoint ~ '^https://(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|[a-z0-9-]+\.notify\.windows\.com)/';
$$;

revoke all on function private.is_push_service(text) from public;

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
  if not public.account_is_open() then
    raise exception 'This account is closed' using errcode = 'insufficient_privilege';
  end if;
  if not private.is_push_service(sub_endpoint) then
    raise exception 'Unknown push service' using errcode = 'check_violation';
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

-- 4. A helper made by the Supabase dashboard ------------------------------------------------

-- When a project is created with "enable RLS automatically", Supabase adds public.rls_auto_enable(),
-- a security definer event trigger function that anyone may execute (found by the Security
-- Advisor on staging and production, 22.12). It runs only as an event trigger, so calling it fails,
-- but nobody needs the right to call it. The function and its trigger stay; only the right goes.
do $$
begin
  if to_regprocedure('public.rls_auto_enable()') is not null then
    revoke all on function public.rls_auto_enable() from public, anon, authenticated;
  end if;
end
$$;
