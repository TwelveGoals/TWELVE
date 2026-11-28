-- User tables: profiles, admins, terms_acceptances (DECISIONS.md section 12, issue #11).
--
-- Decisions for this migration (26.10):
-- - Username: English letters, digits, dot and underscore, 3 to 20, stored lowercase. Empty until the tour.
-- - Only the owner reads her profile for now. Reading by others comes with follows (sprint 6).
-- - Only the columns sign-up and the tour need. Later columns come with the screens that use them.
-- - Admins are added by hand with SQL in each environment (README), never in a migration.
-- - The site records terms acceptance right after sign-up (Google sign-up cannot pass it).
-- - Defaults: language from sign-up metadata or Hebrew, theme system, time zone from metadata or UTC.
-- - Users that existed before this migration get a profile too.

-- Helpers -------------------------------------------------------------------

-- True when the name is a time zone Postgres knows, such as 'Asia/Jerusalem'.
create or replace function private.is_valid_time_zone(tz text)
returns boolean
language sql
stable
set search_path = ''
as $$
  select exists (select 1 from pg_catalog.pg_timezone_names where name = tz);
$$;

create or replace function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- profiles ------------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text check (char_length(display_name) between 1 and 50),
  username text unique check (username ~ '^[a-z0-9._]{3,20}$'),
  language text not null default 'he' check (language in ('he', 'en')),
  theme text not null default 'system' check (theme in ('system', 'light', 'dark')),
  -- Both time zones are validated by the profiles_check_time_zones trigger.
  time_zone text not null default 'UTC',
  -- A change made mid-month waits here and becomes time_zone on the 1st of next month.
  pending_time_zone text,
  is_private boolean not null default true,
  -- Set when the account is closed. Final deletion runs 14 days later.
  closed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.profiles is 'One row per user, created on sign-up.';

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function private.set_updated_at();

-- A trigger and not a CHECK: a CHECK runs with the user's rights, and users cannot call private functions.
create or replace function private.check_profile_time_zones()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.is_valid_time_zone(new.time_zone) then
    raise exception 'Unknown time zone: %', new.time_zone using errcode = 'check_violation';
  end if;
  if new.pending_time_zone is not null and not private.is_valid_time_zone(new.pending_time_zone) then
    raise exception 'Unknown time zone: %', new.pending_time_zone using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

create trigger profiles_check_time_zones
  before insert or update of time_zone, pending_time_zone on public.profiles
  for each row execute function private.check_profile_time_zones();

create policy "Users read their own profile"
  on public.profiles for select to authenticated
  using ((select auth.uid()) = id);

create policy "Users update their own profile"
  on public.profiles for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

grant select on public.profiles to authenticated;
grant update (display_name, username, language, theme, time_zone, pending_time_zone, is_private)
  on public.profiles to authenticated;

-- Profile values from sign-up metadata. Anything missing or invalid falls back to the defaults,
-- so a bad value never blocks a sign-up.
create or replace function private.insert_profile_for(u auth.users)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  meta jsonb := coalesce(u.raw_user_meta_data, '{}'::jsonb);
  name text := nullif(left(btrim(coalesce(meta ->> 'full_name', meta ->> 'name', '')), 50), '');
  lang text := meta ->> 'language';
  tz text := meta ->> 'time_zone';
begin
  insert into public.profiles (id, display_name, language, time_zone)
  values (
    u.id,
    name,
    case when lang in ('he', 'en') then lang else 'he' end,
    case when private.is_valid_time_zone(tz) then tz else 'UTC' end
  )
  on conflict (id) do nothing;
end;
$$;

create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.insert_profile_for(new);
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- Users who signed up before this migration.
select private.insert_profile_for(u) from auth.users u;

-- admins --------------------------------------------------------------------

create table public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

comment on table public.admins is 'Admins. Added by hand with SQL in each environment, see README.';

-- Used by policies and by the site (link to the admin screen in settings).
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.admins where user_id = (select auth.uid()));
$$;

revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

create policy "Admins read the admin list"
  on public.admins for select to authenticated
  using ((select public.is_admin()));

grant select on public.admins to authenticated;

-- terms_acceptances ---------------------------------------------------------

create table public.terms_acceptances (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  terms_version text not null check (char_length(terms_version) between 1 and 32),
  accepted_at timestamptz not null default now(),
  unique (user_id, terms_version)
);

comment on table public.terms_acceptances is 'Which version of the terms and privacy policy each user accepted, and when.';

create policy "Users read their own acceptances"
  on public.terms_acceptances for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users record their own acceptance"
  on public.terms_acceptances for insert to authenticated
  with check ((select auth.uid()) = user_id);

-- Only the version is written by the user. user_id and accepted_at come from the database.
grant select on public.terms_acceptances to authenticated;
grant insert (terms_version) on public.terms_acceptances to authenticated;

-- Internal helpers are never callable through the API.
revoke all on function private.is_valid_time_zone(text) from public;
revoke all on function private.set_updated_at() from public;
revoke all on function private.check_profile_time_zones() from public;
revoke all on function private.insert_profile_for(auth.users) from public;
revoke all on function private.handle_new_user() from public;
