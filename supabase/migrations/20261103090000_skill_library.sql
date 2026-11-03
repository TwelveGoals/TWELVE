-- Skill library: skill_categories, units, skills (DECISIONS.md sections 3, 4 and 12, issue #31).
--
-- Decisions for this migration (3.11):
-- - The library is real content, so it is seeded here and reaches staging and production.
-- - 9 categories in everyday words (replacing the 11 in section 3). "Your own challenge" is not a row:
--   it is the path where a user suggests a skill of her own, built with journey setup.
-- - 30 skills from the demo plus 4 more light challenges. Meditation is one row, tagged light.
-- - The name is the general skill and the description is the specific goal, in both languages.
-- - Every row has a UUID and a fixed code that is the same in every environment.
-- - Categories and units change only through migrations. Skills are written by admins only for now;
--   user suggestions come with journey setup (sprint 3).

-- skill_categories ----------------------------------------------------------

create table public.skill_categories (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[a-z][a-z0-9_]{1,31}$'),
  name_he text not null check (char_length(btrim(name_he)) between 1 and 40),
  name_en text not null check (char_length(btrim(name_en)) between 1 and 40),
  sort_order smallint not null unique,
  created_at timestamptz not null default now()
);

comment on table public.skill_categories is 'Skill categories. Changed only through migrations.';

create policy "Signed-in users read the categories"
  on public.skill_categories for select to authenticated
  using (true);

grant select on public.skill_categories to authenticated;

-- units ---------------------------------------------------------------------

create table public.units (
  id uuid primary key default gen_random_uuid(),
  -- Done or not has no number, so it has no units.
  metric_type text not null
    check (metric_type in ('time', 'count', 'duration', 'distance', 'score', 'weight', 'pace', 'streak')),
  code text not null check (code ~ '^[a-z][a-z0-9_]{1,31}$'),
  name_he text not null check (char_length(btrim(name_he)) between 1 and 40),
  name_en text not null check (char_length(btrim(name_en)) between 1 and 40),
  -- True for time: finishing faster is harder.
  lower_is_harder boolean not null default false,
  sort_order smallint not null default 0,
  created_at timestamptz not null default now(),
  unique (metric_type, code),
  -- Lets skills check that their unit belongs to their metric type.
  unique (id, metric_type)
);

comment on table public.units is 'Units of each metric type. Changed only through migrations.';

create policy "Signed-in users read the units"
  on public.units for select to authenticated
  using (true);

grant select on public.units to authenticated;

-- skills --------------------------------------------------------------------

create table public.skills (
  id uuid primary key default gen_random_uuid(),
  -- Set for library skills. A user's suggestion has none until an admin adds it.
  code text unique check (code ~ '^[a-z][a-z0-9_]{1,31}$'),
  category_id uuid not null references public.skill_categories (id),
  name_he text check (char_length(btrim(name_he)) between 1 and 60),
  name_en text check (char_length(btrim(name_en)) between 1 and 60),
  description_he text check (char_length(btrim(description_he)) between 1 and 200),
  description_en text check (char_length(btrim(description_en)) between 1 and 200),
  -- The goal offered when the skill is chosen. The user can change it before the lock.
  default_metric_type text not null
    check (default_metric_type in ('time', 'count', 'duration', 'distance', 'score', 'weight', 'pace', 'streak', 'done')),
  default_target numeric check (default_target > 0),
  default_unit_id uuid,
  -- "Light, everyday challenges", offered for an empty month.
  is_light boolean not null default false,
  status text not null default 'pending' check (status in ('published', 'pending', 'rejected', 'merged')),
  suggested_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (default_unit_id, default_metric_type) references public.units (id, metric_type),
  constraint skills_has_name check (name_he is not null or name_en is not null),
  constraint skills_target_matches_metric check (
    case when default_metric_type = 'done'
      then default_target is null and default_unit_id is null
      else default_target is not null and default_unit_id is not null
    end),
  -- Product rule 9: publishing is blocked until name and description exist in Hebrew and English.
  constraint skills_published_in_both_languages check (
    status <> 'published'
    or (name_he is not null and name_en is not null and description_he is not null and description_en is not null))
);

comment on table public.skills is 'The skill library and users'' suggestions. Only published skills are offered to everyone.';

create index skills_category_id_idx on public.skills (category_id);
create index skills_default_unit_id_idx on public.skills (default_unit_id);
create index skills_suggested_by_idx on public.skills (suggested_by);

create trigger skills_set_updated_at
  before update on public.skills
  for each row execute function private.set_updated_at();

create policy "Users read published skills and their own suggestions"
  on public.skills for select to authenticated
  using (status = 'published' or suggested_by = (select auth.uid()) or (select public.is_admin()));

create policy "Admins add skills"
  on public.skills for insert to authenticated
  with check ((select public.is_admin()));

create policy "Admins change skills"
  on public.skills for update to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

-- No delete: a skill leaves the library by being rejected or merged.
grant select, insert, update on public.skills to authenticated;

-- Seed: categories ----------------------------------------------------------

insert into public.skill_categories (code, name_he, name_en, sort_order) values
  ('strength', 'כוח וגמישות', 'Strength and flexibility', 1),
  ('outdoor_sports', 'ספורט בחוץ', 'Outdoor sports', 2),
  ('languages', 'שפות', 'Languages', 3),
  ('music', 'מוזיקה', 'Music', 4),
  ('art_crafts', 'אמנות ועבודת יד', 'Art and crafts', 5),
  ('cooking', 'בישול ואפייה', 'Cooking and baking', 6),
  ('brain', 'אימון למוח', 'Brain training', 7),
  ('coding', 'תכנות', 'Coding', 8),
  ('habits', 'הרגלים טובים', 'Good habits', 9);

-- Seed: units ---------------------------------------------------------------

insert into public.units (metric_type, code, name_he, name_en, lower_is_harder, sort_order) values
  ('time', 'seconds', 'שניות', 'seconds', true, 1),
  ('time', 'minutes', 'דקות', 'minutes', true, 2),
  ('time', 'hours', 'שעות', 'hours', true, 3),
  ('count', 'reps', 'חזרות', 'reps', false, 1),
  ('count', 'times', 'פעמים', 'times', false, 2),
  ('count', 'items', 'פריטים', 'items', false, 3),
  ('count', 'words', 'מילים', 'words', false, 4),
  ('count', 'exercises', 'תרגילים', 'exercises', false, 5),
  ('duration', 'seconds', 'שניות', 'seconds', false, 1),
  ('duration', 'minutes', 'דקות', 'minutes', false, 2),
  ('distance', 'meters', 'מטרים', 'meters', false, 1),
  ('distance', 'km', 'ק״מ', 'km', false, 2),
  ('score', 'percent', '%', '%', false, 1),
  ('score', 'points', 'נקודות', 'points', false, 2),
  ('weight', 'kg', 'ק״ג', 'kg', false, 1),
  ('pace', 'words_per_minute', 'מילים לדקה', 'words per minute', false, 1),
  ('pace', 'reps_per_minute', 'חזרות לדקה', 'reps per minute', false, 2),
  ('pace', 'km_per_hour', 'קמ״ש', 'km/h', false, 3),
  ('streak', 'days_in_a_row', 'ימים ברצף', 'days in a row', false, 1),
  ('streak', 'days_in_total', 'ימים בסך הכול', 'days in total', false, 2);

-- Seed: skills --------------------------------------------------------------

insert into public.skills (
  code, category_id, name_he, name_en, description_he, description_en,
  default_metric_type, default_target, default_unit_id, is_light, status
)
select s.code, c.id, s.name_he, s.name_en, s.description_he, s.description_en,
  s.metric_type, s.target, u.id, s.is_light, 'published'
from (values
  -- Strength and flexibility
  ('handstand', 'strength', 'עמידת ידיים', 'Handstand', 'לעמוד על הידיים בלי להישען על קיר', 'Hold a handstand without a wall', 'duration', 30, 'seconds', false),
  ('pull_ups', 'strength', 'מתחים', 'Pull-ups', 'לעשות מתחים ברצף, בסט אחד', 'Do pull-ups in one set', 'count', 40, 'reps', false),
  ('splits', 'strength', 'שפגט', 'Splits', 'לרדת לשפגט מלא', 'Do a full split', 'done', null, null, false),
  ('stretching', 'strength', 'מתיחות', 'Stretching', 'להתמתח 10 דקות ביום', 'Stretch for 10 minutes a day', 'streak', 25, 'days_in_total', true),
  -- Outdoor sports
  ('running', 'outdoor_sports', 'ריצה', 'Running', 'לרוץ 5 ק״מ', 'Run 5 km', 'time', 25, 'minutes', false),
  ('swimming', 'outdoor_sports', 'שחייה', 'Swimming', 'לשחות ברצף בלי לעצור', 'Swim without stopping', 'distance', 1000, 'meters', false),
  ('cycling', 'outdoor_sports', 'רכיבה על אופניים', 'Cycling', 'לרכוב מרחק ארוך ביום אחד', 'Ride a long distance in one day', 'distance', 100, 'km', false),
  ('hiking', 'outdoor_sports', 'טיול רגלי', 'Hiking', 'ללכת מסלול ארוך ביום אחד', 'Hike a long trail in one day', 'distance', 20, 'km', false),
  ('walking', 'outdoor_sports', 'הליכה', 'Walking', 'ללכת 20 דקות ביום', 'Walk for 20 minutes a day', 'streak', 25, 'days_in_total', true),
  -- Languages
  ('speaking', 'languages', 'דיבור בשפה חדשה', 'Speaking a new language', 'לנהל שיחה בשפה חדשה', 'Hold a conversation in a new language', 'duration', 30, 'minutes', false),
  ('vocabulary', 'languages', 'אוצר מילים', 'Vocabulary', 'לעבור מבחן של 500 מילים בשפה חדשה', 'Pass a 500-word test in a new language', 'score', 90, 'percent', false),
  ('listening', 'languages', 'הבנת הנשמע', 'Listening', 'להבין פודקאסט של 10 דקות בשפה חדשה', 'Understand a 10-minute podcast in a new language', 'score', 90, 'percent', false),
  -- Music
  ('guitar', 'music', 'גיטרה', 'Guitar', 'לעבור בין 4 אקורדים בלי לעצור', 'Switch between 4 chords without stopping', 'count', 40, 'times', false),
  ('piano', 'music', 'פסנתר', 'Piano', 'לנגן קטע שלם', 'Play a full piece', 'duration', 3, 'minutes', false),
  ('singing', 'music', 'שירה', 'Singing', 'לשיר שיר שלם בלי לזייף', 'Sing a full song in tune', 'score', 90, 'percent', false),
  ('ear_training', 'music', 'שמיעה מוזיקלית', 'Ear training', 'לזהות תווים לפי השמיעה, ברצף', 'Name notes by ear, in a row', 'count', 20, 'items', false),
  ('freestyle_rap', 'music', 'ראפ מאולתר', 'Freestyle rap', 'לאלתר ראפ בלי לעצור', 'Freestyle rap without stopping', 'duration', 3, 'minutes', false),
  -- Art and crafts
  ('face_drawing', 'art_crafts', 'ציור פנים', 'Drawing faces', 'לצייר דיוקן פנים שאפשר לזהות', 'Draw a face people can recognize', 'time', 30, 'minutes', false),
  ('knitting', 'art_crafts', 'סריגה', 'Knitting', 'לסרוג צעיף שלם', 'Knit a whole scarf', 'done', null, null, false),
  ('woodworking', 'art_crafts', 'נגרות', 'Woodworking', 'לבנות מדף ספרים', 'Build a bookshelf', 'done', null, null, false),
  ('pottery', 'art_crafts', 'קדרות', 'Pottery', 'לעצב על האובניים קערות זהות', 'Throw matching bowls on the wheel', 'count', 6, 'items', false),
  -- Cooking and baking
  ('bread_baking', 'cooking', 'אפיית לחם', 'Baking bread', 'לאפות לחם מחמצת', 'Bake a sourdough loaf', 'done', null, null, false),
  ('chopping', 'cooking', 'חיתוך ירקות', 'Chopping vegetables', 'לחתוך בצל לקוביות קטנות', 'Dice an onion into small cubes', 'time', 60, 'seconds', false),
  ('hosting_dinner', 'cooking', 'ארוחה לאורחים', 'Hosting a dinner', 'לבשל ארוחה של 3 מנות לאורחים', 'Cook a 3-course dinner for guests', 'done', null, null, false),
  -- Brain training
  ('rubiks_cube', 'brain', 'קובייה הונגרית', 'Rubik''s cube', 'לפתור קובייה הונגרית 3×3', 'Solve a 3×3 Rubik''s cube', 'time', 60, 'seconds', false),
  ('memory', 'brain', 'אימון זיכרון', 'Memory training', 'לזכור חפיסת קלפים מעורבבת לפי הסדר', 'Memorize a shuffled deck of cards in order', 'time', 3, 'minutes', false),
  ('mental_math', 'brain', 'חשבון בראש', 'Mental math', 'להכפיל שני מספרים דו-ספרתיים בראש', 'Multiply two 2-digit numbers in your head', 'time', 15, 'seconds', false),
  -- Coding
  ('app_building', 'coding', 'בניית אפליקציה', 'Building an app', 'לבנות ולפרסם אפליקציה שעובדת', 'Build and publish a working app', 'done', null, null, false),
  ('coding_exercises', 'coding', 'תרגילי תכנות', 'Coding exercises', 'לפתור תרגילי תכנות', 'Solve coding exercises', 'count', 30, 'exercises', false),
  ('exam_prep', 'coding', 'לימוד למבחן', 'Studying for a test', 'לעבור מבחן ב-SQL, השפה לשליפת נתונים', 'Pass a test in SQL, the language for querying data', 'score', 90, 'percent', false),
  -- Good habits
  ('meditation', 'habits', 'מדיטציה', 'Meditation', 'לעשות מדיטציה 5 דקות כל יום', 'Meditate for 5 minutes every day', 'streak', 30, 'days_in_a_row', true),
  ('early_rising', 'habits', 'קימה מוקדמת', 'Early rising', 'לקום לפני 6:30 בבוקר', 'Wake up before 6:30 in the morning', 'streak', 25, 'days_in_total', false),
  ('reading', 'habits', 'קריאה', 'Reading', 'לקרוא 10 עמודים ביום', 'Read 10 pages a day', 'streak', 25, 'days_in_total', true),
  ('journal', 'habits', 'כתיבת יומן', 'Journal writing', 'לכתוב 3 שורות ביומן כל יום', 'Write 3 journal lines every day', 'streak', 30, 'days_in_a_row', true)
) as s (code, category, name_he, name_en, description_he, description_en, metric_type, target, unit, is_light)
join public.skill_categories c on c.code = s.category
left join public.units u on u.metric_type = s.metric_type and u.code = s.unit;
