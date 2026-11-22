-- The weekly check-in opens on the week's Thursday morning and closes at the end of its Saturday
-- (motzaei Shabbat), all within the same week, in the user's time zone (Miri and Odelya, 22.11, #86).
-- Some practise only until Thursday; Friday and Saturday are their days off. It was open from the
-- week's Friday until the Tuesday after (#67).

create or replace function private.weekly_checkins_before_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  today date;
begin
  if auth.uid() is not null and new.user_id is distinct from auth.uid() then
    raise exception 'A check-in is written only by its own user' using errcode = 'insufficient_privilege';
  end if;
  if tg_op = 'UPDATE' and new.week_starts_on is distinct from old.week_starts_on then
    raise exception 'A check-in stays on its week' using errcode = 'check_violation';
  end if;

  today := private.user_today(new.user_id);
  if today < new.week_starts_on + 4 then
    raise exception 'This week''s check-in opens on Thursday' using errcode = 'check_violation';
  end if;
  if today > new.week_starts_on + 6 then
    raise exception 'This week''s check-in is closed';
  end if;

  if tg_op = 'INSERT' then
    select j.id into new.journey_id
    from public.journeys j
    where j.user_id = new.user_id
      and new.week_starts_on + 6 >= j.starts_on
      and new.week_starts_on < j.starts_on + interval '12 months';
    if new.journey_id is null then
      raise exception 'This week is outside the journey' using errcode = 'check_violation';
    end if;
  end if;
  return new;
end;
$$;

comment on table public.weekly_checkins is
  'How a week went. Open from its Thursday to the end of its Saturday, in the user''s time zone.';
