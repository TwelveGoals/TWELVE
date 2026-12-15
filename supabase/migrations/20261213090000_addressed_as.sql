-- How the app addresses the user in Hebrew (#95, decisions of 13.12, Miri and Odelya).
-- Feminine, masculine, or neutral (null), which is the default and the Hebrew the app had before.
-- Asked in the profile step after the tour; changed in settings. English is the same for all.

alter table public.profiles
  add column addressed_as text check (addressed_as in ('female', 'male'));

comment on column public.profiles.addressed_as is
  'Hebrew form of address: female, male, or null for neutral (the default).';

grant update (addressed_as) on public.profiles to authenticated;
