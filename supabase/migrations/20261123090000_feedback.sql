-- Feedback to the developers (issue #91, decisions of 21.11 and 23.11, Odelya).
--
-- - A user writes a short note: a bug, an idea or something else, up to 1000 characters. The screen
--   and the language she was in are saved with it, so a bug can be found again.
-- - Up to 5 notes a day per user (24 hours back, by the app's clock), so the table cannot be flooded.
-- - A user writes only her own and cannot read them back. Admins read them; until the admin screen
--   (sprint 7), in the Supabase dashboard.
-- - Deleted with the account (cascade).

create table public.feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind text not null check (kind in ('bug', 'idea', 'other')),
  message text not null check (char_length(btrim(message)) between 1 and 1000),
  -- Where the user was: the app's path (no query string) and its language.
  route text check (char_length(route) <= 200),
  language text not null check (language in ('he', 'en')),
  created_at timestamptz not null default now()
);

comment on table public.feedback is
  'Feedback to the developers. Users write their own (5 a day); only admins read it.';

create index feedback_user_created_idx on public.feedback (user_id, created_at);

create or replace function private.feedback_before_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is not null and new.user_id is distinct from auth.uid() then
    raise exception 'Feedback is written only by its own user' using errcode = 'insufficient_privilege';
  end if;
  -- The app's clock, so the limit can be tested with the test clock.
  new.created_at := public.app_now();
  if (select count(*) from public.feedback f
      where f.user_id = new.user_id
        and f.created_at > new.created_at - interval '24 hours') >= 5 then
    raise exception 'Too much feedback today' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

create trigger feedback_before_insert
  before insert on public.feedback
  for each row execute function private.feedback_before_insert();

create policy "Users send their own feedback"
  on public.feedback for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Admins read feedback"
  on public.feedback for select to authenticated
  using ((select public.is_admin()));

grant select on public.feedback to authenticated;
grant insert (kind, message, route, language) on public.feedback to authenticated;
