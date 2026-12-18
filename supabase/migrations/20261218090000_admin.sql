-- The admin screen (#123, decisions of 18.12, Miri and Odelya; product rules 9 and 10).
--
-- - Suggestions: an admin fills in the missing language and the default goal, then publishes,
--   rejects, or merges the suggestion with a skill already in the library (merged_into). The
--   suggester's goal never changes: a locked goal is never edited (rule 3).
-- - The library: admins edit every skill, and may hide one (status 'hidden'). A hidden skill is not
--   offered any more; whoever already chose it keeps it.
-- - A skill stays readable to every user whose journey uses it, whatever its status, so a hidden,
--   rejected or merged skill still shows its name in her journey.
-- - Feedback: admins mark a note handled (handled_at).
-- - A new suggestion adds a bell notification for every admin at once (rule 9).

-- skills --------------------------------------------------------------------

alter table public.skills drop constraint skills_status_check;
alter table public.skills add constraint skills_status_check
  check (status in ('published', 'pending', 'rejected', 'merged', 'hidden'));

alter table public.skills add column merged_into uuid references public.skills (id);
alter table public.skills add constraint skills_merged_has_target check (
  (status = 'merged') = (merged_into is not null));
alter table public.skills add constraint skills_not_merged_into_itself check (merged_into <> id);

create index skills_merged_into_idx on public.skills (merged_into);

comment on column public.skills.merged_into is
  'Set when an admin merged this suggestion with a skill already in the library.';

drop policy "Users read published skills and their own suggestions" on public.skills;
create policy "Users read published skills, their own suggestions and the skills they chose"
  on public.skills for select to authenticated
  using (
    status = 'published'
    or suggested_by = (select auth.uid())
    or (select public.is_admin())
    or exists (
      select 1 from public.stations st
      where st.skill_id = skills.id and st.user_id = (select auth.uid())
    )
  );

-- Merging points at a published skill only, so a suggestion never leads to another suggestion.
create or replace function private.skills_check_merge()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.merged_into is not null
     and new.merged_into is distinct from old.merged_into
     and not exists (
       select 1 from public.skills s where s.id = new.merged_into and s.status = 'published'
     ) then
    raise exception 'A suggestion is merged only with a published skill' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

revoke all on function private.skills_check_merge() from public;

create trigger skills_check_merge
  before update on public.skills
  for each row execute function private.skills_check_merge();

-- The bell: a new suggestion tells every admin at once (rule 9) ----------------

alter table public.notifications drop constraint notifications_type_check;
alter table public.notifications add constraint notifications_type_check check (type in (
  'checkin_open',
  'empty_month_7', 'empty_month_3', 'empty_month_1',
  'log_on_time',
  'month_summary',
  'skill_suggested'
));

-- params: the suggestion's name as the user wrote it, in her language.
create or replace function private.notify_admins_of_suggestion()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  admin record;
begin
  if new.status = 'pending' and new.suggested_by is not null then
    for admin in select a.user_id from public.admins a where a.user_id <> new.suggested_by loop
      perform private.notify(admin.user_id, 'skill_suggested', 'skill_suggested:' || new.id,
                             jsonb_build_object('name', coalesce(new.name_he, new.name_en)));
    end loop;
  end if;
  return new;
end;
$$;

revoke all on function private.notify_admins_of_suggestion() from public;

create trigger skills_notify_admins
  after insert on public.skills
  for each row execute function private.notify_admins_of_suggestion();

-- feedback ------------------------------------------------------------------

alter table public.feedback add column handled_at timestamptz;

comment on column public.feedback.handled_at is 'Set when an admin marked the note handled.';

create policy "Admins mark feedback handled"
  on public.feedback for update to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

grant update (handled_at) on public.feedback to authenticated;
