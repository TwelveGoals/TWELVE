-- "Your own challenge": users suggest skills (product rule 9, issue #51, decisions of 10.11).
--
-- - The suggestion is a pending skill in the user's name, with a name in her language and a category.
--   Only she and the admins see it (the select policy from #31), and she can use it right away.
-- - Its metric is chosen later, in the goal step, so a pending skill may have no default metric.
--   A published one still needs it.
-- - Admins see pending suggestions in the admin screen (sprint 7). The notification to admins comes
--   with the notifications system.

alter table public.skills alter column default_metric_type drop not null;

alter table public.skills drop constraint skills_target_matches_metric;
alter table public.skills add constraint skills_target_matches_metric check (
  case when default_metric_type is null or default_metric_type = 'done'
    then default_target is null and default_unit_id is null
    else default_target is not null and default_unit_id is not null
  end);

alter table public.skills add constraint skills_published_has_metric check (
  status <> 'published' or default_metric_type is not null);

-- Added to the admins' insert policy: a user may add only her own pending suggestion.
create policy "Users suggest skills"
  on public.skills for insert to authenticated
  with check (
    status = 'pending'
    and suggested_by = (select auth.uid())
    and code is null
    and not is_light
  );
