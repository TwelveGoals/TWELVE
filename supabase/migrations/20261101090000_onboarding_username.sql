-- Onboarding state and username rules (issue #30, decisions of 1.11).
--
-- Onboarding: one timestamp per step on profiles. The profile step is done when username is set.
-- Order of the flow: complete account, story, tour, profile, home.
--
-- Username: English letters, digits, dot and underscore, 3 to 20, lowercase only (the site lowercases),
-- starts and ends with a letter or digit, no two dots in a row, not a reserved name.

-- Onboarding ----------------------------------------------------------------
alter table public.profiles
  add column story_seen_at timestamptz,
  add column tour_done_at timestamptz;

comment on column public.profiles.story_seen_at is 'When the user finished the inspiration story. Null = not yet.';
comment on column public.profiles.tour_done_at is 'When the user finished the mandatory tour. Null = not yet.';

-- Skipping a step through the API only affects the user's own experience, so the owner sets these.
grant update (story_seen_at, tour_done_at) on public.profiles to authenticated;

-- Username rules ------------------------------------------------------------
create or replace function private.is_valid_username(candidate text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select coalesce(
    candidate ~ '^[a-z0-9][a-z0-9._]{1,18}[a-z0-9]$'
      and candidate !~ '\.\.'
      and candidate <> all (array[
        'about', 'admin', 'administrator', 'api', 'help', 'home', 'login', 'moderator',
        'null', 'official', 'privacy', 'root', 'settings', 'signin', 'signup', 'staff', 'support',
        'system', 'team', 'terms', 'twelve', 'undefined', 'www'
      ]),
    false);
$$;

-- The rules replace the format CHECK from the first profiles migration.
alter table public.profiles drop constraint profiles_username_check;

-- A trigger and not a CHECK, for the same reason as the time zones: users cannot call private functions.
create or replace function private.check_profile_username()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.username is not null and not private.is_valid_username(new.username) then
    raise exception 'Invalid username: %', new.username using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

create trigger profiles_check_username
  before insert or update of username on public.profiles
  for each row execute function private.check_profile_username();

-- Availability --------------------------------------------------------------
-- RLS hides other profiles, so the profile step asks here. Answers only true or false, nothing else
-- about the profile. The user's own current username counts as available to her.
create or replace function public.username_available(candidate text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.is_valid_username(candidate)
    and not exists (
      select 1 from public.profiles p
      where p.username = candidate and p.id is distinct from (select auth.uid())
    );
$$;

revoke execute on function public.username_available(text) from public, anon;
grant execute on function public.username_available(text) to authenticated;
