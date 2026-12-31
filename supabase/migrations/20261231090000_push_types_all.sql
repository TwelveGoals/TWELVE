-- Phone notifications: every kind is ticked by default, and whoever wants fewer unticks them
-- (pre-launch check, 30.12, Miri; decided by Odelya). Replaces the default of 20.12 (reminders
-- only). Admin suggestions only ever reach admins, so having the kind ticked changes nothing for
-- others.
--
-- Existing rows still on the old default move to the new one. No one has phone notifications on
-- production yet (this ships in the same release), so no one's own choice is overwritten there.

alter table public.profiles
  alter column push_types set default '{reminders,checkin,summary,admin}';

update public.profiles
  set push_types = '{reminders,checkin,summary,admin}'
  where push_types = '{reminders}';
