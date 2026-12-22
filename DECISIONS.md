# Twelve: decisions, data and links

The full background document. `CLAUDE.md` is short and always applies; this document holds the details so work can resume from the same place in a new conversation. Updated 24.10.2026.

## 1. Scope change (18.10.2026)

Removed for now: **challenge partners, mentors, and free-form communication between users.** Founder clarification (18.10): the removed "interaction" is free-form content between users, such as text comments on a post or chat. Follows, cheers, feed and profile stay as planned.

| What | Status |
| --- | --- |
| Challenge partners (up to 3 people), invitation, automatic matching, friendly reminder, partner card | Removed |
| Mentors | Removed (was not in the first version before either) |
| Text comments, chat, messages between users | Removed (was never planned) |
| Follows, follow requests for a private profile (approve or reject, re-request after 7 days), follow notifications | **Kept as planned** |
| Milestone feed with names: milestones (week completed, goal achieved, starting over) go into approved followers' feeds. The author can remove them | **Kept as planned** |
| Cheer: counter, a second cheer cancels, aggregated notification to the author | **Kept as planned** |
| Profile visible to others and a public or private setting (private: name shown, content hidden, existing followers stay) | **Kept as planned** |
| Cohort page | **Kept, aggregate data and statistics only.** No participant list and no names. A small cohort is shown without percentages. May change later |

**Screens out of the 27 designed:**

- **Kept (25):** every screen except partners and partner invitation. Home and settings without partner rows and cards. The cohort page becomes a data breakdown only.
- **Dropped (2):** partners, partner invitation.

**Data impact:** no tables for partnerships, mentors or comments. There are tables for follows (including requests), milestones and cheers. The cohort is derived from the journey start month, with no table (section 12).

**Plan impact:** phase 3 again includes the social part (without partners) and admin. The plan was updated on 24.10 (section 9).

**The original spec and mockups still include partners, and a cohort page with members.** Those are out of scope.

## 2. Product rules (updated)

1. **Journey:** 12 stations, one month each, always starts on the 1st of next month in the user's time zone.
2. **Goal:** structured. Fields: challenge name, metric type, number, unit, conditions. A larger audience counts as a harder level.
3. **Lock:** on the 1st of the month, not editable by anyone. Explicit confirmation before.
4. **Result (updated 24.10):** determined automatically from the logs, with no self-report. The goal is achieved when at least one session in the month met the number and every condition (each log marks which conditions were met). "Achieved" shows immediately and a milestone is created. Logs for days in the month can be completed until one day after it ends (in the user's time zone), then the result locks: achieved or not achieved.
5. **Repeat and block:** same goal = same goal key. Achieved: blocked for 12 months after the month it was achieved. Not achieved: allowed again only after a one-month gap. The same skill at a different level = a new challenge (harder after success, easier after failure). In the month after a summary, only new challenges are suggested.
6. **Gap:** gap = sessions planned up to today minus sessions done. 1: gentle, 2 to 3: balanced, 4 or more: firm. No message on the first day of the month. Calculated once a day and on every log. The message shows in the "Your pace" card on home, not as a notification.
7. **Logging and check-in:** one practice log per session (duration, result, ticked conditions if the goal has conditions, note). Reminders to log on time in the last three days of the month. Weekly check-in by Sunday. Reminders in the bell only (defaults: daily 19:00, Sunday 18:00, to confirm).
8. **Empty month:** allowed, counts as not achieved. Reminder suggesting a light challenge a week before month end and again three days before.
9. **Skill suggestions:** a free-form skill needs no prior approval. The user continues immediately, admins are notified (bell and email) and can add it to the library, merge, reject or leave pending. Publishing is blocked until name and description exist in Hebrew and English.
10. **Admins:** per-account permission (both founders). Admin screen reached through settings.
11. **Year end:** end screen and an option for a new journey. All data is kept in history, and blocks on achieved goals carry over. Needed only after 12 months, can ship after launch.
12. **Account deletion:** closed immediately, 14 days to restore, then all data is permanently deleted. Signing in within the 14 days restores the account.
13. **Language and time zone:** Hebrew and English are identical. The time zone is detected silently from the browser, with no location permission and no prompt. A message shows only if detection fails or the browser requires it. A change mid-month takes effect next month.
14. **Email verification** blocks progress. Google users are verified automatically.

## 3. Structured goal data

**Metric types and units:** time (seconds, minutes, hours, lower is harder), count (reps, times, items, words, exercises), duration (seconds, minutes), distance (meters, km), score or accuracy (%, points), weight (kg), pace (words per minute, reps per minute, km/h), streak days (days in a row, days in total), done or not (no number).

**Optional conditions:** in one go, no mistakes, no help or notes, in front of a witness, in front of an audience (at least N people).

**Categories (9, decided 3.11, in everyday words):** strength and flexibility, outdoor sports, languages, music, art and crafts, cooking and baking, brain training, coding, good habits. They replace the original 11 (body, language, creative, thinking, music, cooking and food, tech and code, health and mind, outdoors and nature, crafts, free), which did not match how people think about skills.

## 4. Initial skill library (34 skills, decided 3.11)

The HE column is app content and stays in Hebrew. The name is the general skill and the description is the specific goal, in both languages (decided 3.11). Every row also has a fixed code, the same in every environment. Seeded by migration `20261103090000_skill_library.sql` (issue #31).

| Category | EN | HE | Metric and default |
| --- | --- | --- | --- |
| Strength and flexibility | Handstand | עמידת ידיים | Duration, 30 seconds |
| Strength and flexibility | Pull-ups | מתחים | Count, 40 reps |
| Strength and flexibility | Splits | שפגט | Done or not |
| Strength and flexibility | Stretching (light) | מתיחות | Days in total, 25 |
| Outdoor sports | Running | ריצה | Time, under 25 minutes |
| Outdoor sports | Swimming | שחייה | Distance, 1000 meters |
| Outdoor sports | Cycling | רכיבה על אופניים | Distance, 100 km |
| Outdoor sports | Hiking | טיול רגלי | Distance, 20 km |
| Outdoor sports | Walking (light) | הליכה | Days in total, 25 |
| Languages | Speaking a new language | דיבור בשפה חדשה | Duration, 30 minutes |
| Languages | Vocabulary | אוצר מילים | Score, 90% |
| Languages | Listening | הבנת הנשמע | Score, 90% |
| Music | Guitar | גיטרה | Count, 40 times |
| Music | Piano | פסנתר | Duration, 3 minutes |
| Music | Singing | שירה | Score, 90% |
| Music | Ear training | שמיעה מוזיקלית | Count, 20 items |
| Music | Freestyle rap | ראפ מאולתר | Duration, 3 minutes |
| Art and crafts | Drawing faces | ציור פנים | Time, under 30 minutes |
| Art and crafts | Knitting | סריגה | Done or not |
| Art and crafts | Woodworking | נגרות | Done or not |
| Art and crafts | Pottery | קדרות | Count, 6 items |
| Cooking and baking | Baking bread | אפיית לחם | Done or not |
| Cooking and baking | Chopping vegetables | חיתוך ירקות | Time, under 60 seconds |
| Cooking and baking | Hosting a dinner | ארוחה לאורחים | Done or not |
| Brain training | Rubik's cube | קובייה הונגרית | Time, under 60 seconds |
| Brain training | Memory training | אימון זיכרון | Time, under 3 minutes |
| Brain training | Mental math | חשבון בראש | Time, under 15 seconds |
| Coding | Building an app | בניית אפליקציה | Done or not |
| Coding | Coding exercises | תרגילי תכנות | Count, 30 exercises |
| Coding | Studying for a test | לימוד למבחן | Score, 90% |
| Good habits | Meditation (light) | מדיטציה | Days in a row, 30 |
| Good habits | Early rising | קימה מוקדמת | Days in total, 25 |
| Good habits | Reading (light) | קריאה | Days in total, 25 |
| Good habits | Journal writing (light) | כתיבת יומן | Days in a row, 30 |

**Light, everyday challenges** (a library tag): meditation, stretching, reading, journal writing, walking. Meditation is a single row, since the light version matched the regular one.

**Your own challenge** is not a library row. It is the path where a user suggests a skill of her own (rule 9), built with journey setup.

## 5. Max Deutsch's story: animation data

Started on 1.11.2016. Data from M2M Day 1 and a Brown Alumni Magazine article (to verify again during development). He succeeded in 11 of 12, after predicting 9. The story wording is a draft, to be decided during development, and needs Max's permission to tell it.

| Month | Challenge | Result |
| --- | --- | --- |
| Nov 2016 | Memorize a deck of cards in under 2 minutes | Achieved |
| Dec | Realistic self-portrait | Achieved |
| Jan 2017 | Rubik's cube in under 20 seconds | Achieved (17 seconds) |
| Feb | Standing backflip | Achieved |
| Mar | 5-minute improvised blues guitar solo | Achieved |
| Apr | 30-minute conversation in Hebrew about the future of technology | Achieved |
| May | Build a self-driving car | Achieved |
| Jun | Perfect pitch: identify 20 random notes in a row | Achieved |
| Jul | Saturday New York Times crossword | Achieved |
| Aug | 40 pull-ups in a row | Achieved |
| Sep | 3 minutes of freestyle rap in a row | Achieved |
| Oct 2017 | Beat Magnus Carlsen at chess (game in Hamburg, November) | Not achieved |

**Animation behavior:** text first, the animation below it starts when scrolled into view. Tapping a station reveals it immediately. The "Continue" button appears only after all 12 stations are revealed. No skip. Users who ask for reduced motion see a static version. Shown once, on first sign-up.

## 6. Gap message wording (demo)

The Hebrew lines are app content and stay in Hebrew.

- Gentle: You're a little behind this month. A short session today gets you back on track. / יש קצת פיגור החודש. אימון קצר היום יחזיר למסלול.
- Balanced: You're 2 sessions behind your plan. 30 minutes today closes the gap. You set this goal, so keep it. / יש פער של 2 אימונים מהתוכנית. 30 דקות היום סוגרות אותו. היעד נקבע על ידך, ונעול.
- Firm: 4 sessions missed. At this pace you finish at 1:24, not under 1:00. Practice today. / פוספסו 4 אימונים. בקצב הנוכחי הזמן הסופי יהיה 1:24 ולא מתחת ל-1:00. הגיע הזמן להתאמן.

Recommended: add 3 wordings per tone to avoid repetition.

## 7. Notifications in scope

Bell (in scope): weekly check-in coming up, daily practice reminder, 7 and 3 days before month end with no challenge, reminder to log on time in the last three days of the month (24.10), month summary ready, skill suggestion accepted, skill suggestion rejected (only if a reason was written), new skill suggestion (for admins, also by email).

Email (in scope): email verification, password reset (valid 60 minutes), new skill suggestion for admins, account deletion scheduled, account restored or deleted, weekly check-in reminder (only for those who turned it on).

**Returned (18.10):** started following, follow request, request approved, cheer (aggregated), cohort start, cohort summary. **Removed:** partnerships (invitation, matching, spot taken, reminder, leaving).

Fixed email structure: subject up to 50 characters, preview text, greeting by name, a single-purpose body, one primary button, fallback link, security note, footer with privacy and support. Format: table-based HTML with inline CSS, up to 600px, plain-text version, two versions (Hebrew with `dir=rtl`, and English), no click tracking in sensitive emails. The database stores type and parameters, not text.

## 8. Infrastructure decisions

- **Approved for the first version:** TypeScript, React + Vite, free Supabase, Supabase Auth, Cloudflare Pages, pg_cron + Edge Functions, bell + Resend, react-i18next, RLS, Sentry + UptimeRobot + Cloudflare Web Analytics.
- **Environments:** local, staging, production. Work in VS Code.
- **Daily reminders:** bell only.
- **Videos (24.10):** not before launch. Maybe a feature after launch (Cloudflare R2).
- **Photos and recordings in the journal (24.10):** removed from the first version, back in a later version. No table and no Storage for now.
- **Backups:** option 2 now (GitHub Actions, free nightly export to external storage, quarterly restore test). Option 4 before launch (Supabase Pro with daily backup + weekly external copy). The payment decision is made then.
- **Payments before launch (decide then):** Supabase Pro (about $25 per month, prevents pausing after a week of inactivity), Resend Pro (about $20 per month, because the 100 emails per day quota blocks sign-ups), domain (about $10 to $15 per year). Prices from external sources, to verify.
- **Domain:** bought before the beta opens (section 9). Until then pages.dev. Check availability and trademark for Twelve before launch.
- **Privacy policy and terms of use:** written together, in Hebrew and English, with professional review, before launch. Sign-up has a consent checkbox (version and date).
- **Future list (with "when to switch"):** Next.js, Supabase Pro or Team, Redis and queues, paid hosting, Resend Pro or SES, video processing, search, PostHog, mobile app, point-in-time backup. Details in the infrastructure document.

## 9. Work plan (approved 24.10.2026)

Phase 0 ended on 24.10. The 1.11 gate was not realistic, so option B was chosen: a **test clock** on staging only (moves the system date to test locking, month end, reminders and results without waiting for the calendar). Off in production, with an automated test that verifies it.

One-week sprints, Sunday to Saturday. Availability: each partner one to three hours a day for reviews and approvals.

| Sprint | Dates | Content | Gate |
| --- | --- | --- | --- |
| 1 | 25.10 to 31.10 | Migrations for profiles, admins and terms acceptance. Sign-up and sign-in (email, Google, verification, reset). Responsive shell and bottom bar | Sign-up and sign-in on staging |
| 2 | 1.11 to 7.11 | Skill library, inspiration story, tour with profile, username and privacy choice, test clock | Full sign-up |
| 3 | 8.11 to 14.11 | Journey and goal setup, repeat and block, confirmation, lock, time zone | **Internal alpha 14.11** |
| 4 | 15.11 to 21.11 | Home, logging with conditions, check-in, gap and tone, automatic result, timeline and calendar | A month end to end |
| 5 | 22.11 to 28.11 | Bell and scheduled jobs, reminders, month summary, empty month, next challenge, settings | **Beta opens 26.11** |
| 6 | 29.11 to 5.12 | **Changed 29.11:** Sentry and Web Analytics, story speed, the terms, a code in the sign-up email and a skip on the story, the bell and reminders, choosing the next challenge, phone notifications | First beta lock 1.12 |
| 7 | 6.12 to 12.12 | **Changed 29.11:** the month summary, settings, account deletion, a basic admin screen, address by gender, year end and history, a light challenge if there is room. The social part: after launch, or a slim version, settled when sprint 7 is planned | **Feature freeze 13.12** (in practice 20.12, see the log) |
| 8 | 20.12 to 26.12 | **Changed 20.12** (sprint 7 slipped a week for Hanukkah): beta fixes, security, accessibility, performance, backups, monitoring, payment decisions, production preparation | Joint check 25.12 |
| 9 | 27.12 to 31.12 | Production release 29.12, final fixes, launch (sprint 10 folded into it) | **Launch 31.12**, first cohort 1.1.2027 |

**Feature freeze:** from 13.12 only `fix/` and `chore/`, no `feat/`. Whatever is not ready moves to after launch.

**Deferral order if behind:** year end and history, cohort statistics, skill editing in the admin screen, and last the social part.

**Beta:** on production, so the beta users' data is kept and production itself gets tested.

**Domain:** bought only when truly needed: before the beta opens (26.11), so Resend can send verification emails to users (without a verified domain it only sends to the account owner, to verify). About $10 to $15 per year (to verify).

**Tools:** board on GitHub Projects. Sprint = repo milestone with an end date.

## 10. Open questions

- Landing page in the first version?
- Monthly journal: to be discussed in the design phase (photos and recordings removed from the first version).
- Privacy choice screen in the tour: exact wording and placement, in the design phase.
- Success metrics: not defined, to discuss. The decision sets which events we measure.
- How to test database rules (sprint 1, consultation, #10).
- Permission from Max Deutsch to tell his story.
- Domain and the name Twelve, favicon, legal check.
- Gaps from the original ideas: accelerated learning template, full statistics, text comments.

## 11. Architecture, GitHub and way of working (approved 18.10.2026)

**Repo:** private on GitHub, `TwelveGoals/TWELVE`, in a free org owned by both partners (Miri: MiriYaakobi).

| Topic | Decision |
| --- | --- |
| Repo structure | One repo: the site and `supabase/` together. No workspaces |
| Package manager | npm |
| Branches | `main` (production), `develop` (staging), `feat/` `fix/` `chore/` per task |
| Commit messages | Conventional Commits (`feat: ...`, `fix: ...`) |
| Approval enforcement | By agreement, no technical block: free GitHub has no branch protection for private repos (checked 18.10: "Upgrade to GitHub Pro or make this repository public"). Claude never merges itself. Consider GitHub Pro or Team before launch |
| Approvals | Regular PR: automated checks + one partner. Release `develop` to `main`: both |
| Line endings | `.gitattributes` with LF everywhere |
| Code organization | Hybrid: `src/features/<feature>/` + `src/shared/` (ui, hooks, lib) + `src/app/` (entry, routes, providers) |
| Product rules | Source of truth in the database (SQL functions, triggers, RLS, pg_cron). Display calculations in `src/domain/` as pure TypeScript with Vitest tests |
| Data access | `api.ts` and TanStack Query hooks per feature. Types from `supabase gen types` |
| Routes | One central routes file, React Router |
| Design tokens | Hand-written `src/styles/tokens.css`, role names, dark mode via `data-theme` |
| UI translation | `src/locales/en.json` and `he.json`, keys nested by feature. Split above about 1,000 keys. Parity script in `scripts/` |
| Hebrew UI wording (28.10, #13) | Gender-neutral: infinitives, nouns or plural ("יצירת חשבון", "יש להזין שם", "אפשר לנסות שוב"). No slashes like "מבין/ה". The mockups mix forms; the code follows this rule |
| Auth screens (28.10, #13) | Sign-up and sign-in on one screen with a switch, each its own URL (`/sign-up`, `/sign-in`). Name required (1 to 50). Password at least 8 characters, no composition rules, also enforced in Supabase. A required terms checkbox: the version travels in the sign-up metadata and is written to `terms_acceptances` on the first verified sign-in. Google and password reset come in #17 |
| Google and password reset (30.10, #17) | A user who has not accepted the current terms (a new Google user, or anyone after the terms change) sees a "complete account" screen with the terms checkbox before the app. On the first acceptance it also saves the browser's language and time zone to the profile; an existing account keeps its time zone (rule 8). Password reset: the same message whether or not the address has an account; the new-password screen sits outside the guards because the reset link signs the user in |
| Onboarding and username (1.11, #30) | Progress is two timestamps on `profiles` (`story_seen_at`, `tour_done_at`); the profile step is done when `username` is set. Flow: complete account, story, tour, profile, home. Username: 3 to 20 English letters, digits, dot and underscore, lowercase only (the site lowercases what is typed), starts and ends with a letter or digit, no two dots in a row, a short reserved list (admin, twelve, support...). `username_available()` answers only true or false, signed-in users only |
| Test clock (3.11, #32) | `app_now()` is the one "now" for product rules, in the database and the app; record timestamps keep the real `now()`. One shift for all of staging, moved forward while time keeps running, from SQL Editor snippets only. Works only where `private.environment` holds `staging` (added by hand). A daily GitHub Action checks that production reports it off. A banner on the site while it is moved |
| Tour and profile setup (6.11, #36) | Tour of five steps: the journey, a measurable goal locked on the 1st, logging and weekly check-in, the result decided from the logs, follow and cheer. No skip, back from the second step, a link to watch the story again on the first. Then a separate profile screen: username with a live check, and privacy with "Private" preselected. Wording: Private, "your name is shown, but your milestones are visible only to followers you approve"; Public, "anyone signed in can follow you and see your milestones"; changeable in settings. The profile step is shown once; later changes belong in settings |
| Deferred items from sprint 1 (7.11, Odelya) | Google OAuth consent screen to production (#21) stays before the beta on 26.11, together with the domain, auth emails, terms draft and Supabase plan (#46), all in sprint 5. Splitting the JavaScript bundle (#47) waits for the performance sprints (8 to 9); the 500 kB build warning is not raised. Account housekeeping in sprint 3 by both partners (#48): a Bitwarden organization, GitHub two-factor authentication required in the org, and the leftover Cloudflare Worker. From sprint 3 the driver days swap: Miri drives Sunday, Tuesday, Thursday; Odelya Monday, Wednesday, Friday (`CLAUDE.md`) |
| Journeys and stations (8.11, #49) | A journey's 12 stations are created with it; an empty month is a station without a goal. The database sets the start (1st of next month in the user's time zone, by `app_now()`), one journey at a time. The goal is in the station row, conditions as sorted codes plus an audience size. Goal key: readable text from skill, metric, number (30 = 30.0), unit, conditions and audience size, built by the database. Before the 1st a confirmed goal can change, and a change cancels the confirmation; the confirmation time comes from `app_now()`. From the 1st of the month in the user's time zone the goal and its confirmation are locked for everyone, the database owner included; the practice plan stays editable. A goal not confirmed by then stays as a draft and the month counts as empty |
| Visual identity, design system 2.0 (9.11, #42) | Option 6 of the proposals with glassmorphism: purple brand and gradient, teal for success, orange for a gap, gold for moments; cards, bars and inputs in glass over three color blobs, with a solid fallback (reduced transparency, no blur support); Plus Jakarta Sans for English and Rubik for Hebrew, weights up to 800; numbers in the text font; radius 18 to 26; line icons for navigation and filled "moment" icons; the 12-station ring as the recurring motif; no points, streaks or emoji. The responsive mockups were updated to it and to the current scope (no partners, cohort totals only, 5-step tour, profile setup, 9 categories); the mobile sign-up mockups are replaced. Open: Hebrew font, dropping DM Mono, contrast on glass, blur performance on weak phones (to verify) |
| Repeat and block rules (9.11, #50) | The month's result is stored on the station (`result`: reached, not reached, or empty while open), written only by the database (from the logs in sprint 4). Blocks are computed from history across all journeys, counting confirmed goals only: reached, the same goal key is blocked for 12 months from that month; not reached, blocked the month after and open two months later; still in progress, blocked until it has a result. `goal_availability()` gives the screens the reason and the date it opens, and the stations trigger refuses a blocked goal. A user's time zone change waits as pending while she has a journey and applies at once before her first one; the system (the scheduled job of sprint 5) applies it directly. "Harder" and "easier" are decided in sprint 5 |
| Success and gap colors (10.11, Miri and Odelya) | Chosen on a comparison page: success (reached, today, saved) is sea blue, gap (behind, not reached, blocked) is amber gold, never red. Only the tokens changed (`--accent*`, `--warn*`), so every screen follows |
| Light or dark (10.11, #51) | Follows the device by default. A sun or moon button at the top of every screen switches to the other mode; settings offer light, dark or follow the device. The choice is kept in the browser (no flash on load) and in `profiles.theme`, so it follows the user to every device; on sign-in the profile wins |
| Journey setup, step 1 (10.11, #51) | After the profile step the user goes straight to choosing a skill, and can leave it for later: home then shows a card until the first goal is confirmed. The journey is created when step 1 continues, and each step saves into the first station. Layout a (chosen on a live comparison): the 9 categories as tiles with an icon, the skills as chips, and a card with the suggested goal; on a computer, tiles and card side by side. The suggested goal is a suggestion: a pencil lets the user word it her own way (`stations.challenge`, not part of the goal key). No "light" label on skills (each user decides what is easy); the tag stays for rule 8. "Your own challenge" is a pending skill in the user's name and language, with a category; she continues at once, and admins see it in the admin screen (sprint 7) |
| Journey setup step 2 (11.11, #52) | The goal starts from the skill's defaults in the library, and everything can change: measure, number, unit, conditions and audience size (at least 2, 20 suggested). Decimals for time, duration, distance, weight and pace; whole numbers for count, score and streak. Practice plan: 5 sessions of 30 minutes suggested, 1 to 7 sessions and 5 to 90 minutes (5 from 12.11), with the month's hours shown. Duration goals can also be in hours (12.11). A blocked goal is checked while editing (`goal_availability()`) and explained under the goal with when it opens; "Continue" stays active and points to the reason. "Continue" saves the goal and the plan into the first station, then step 3 confirms |
| Journey setup step 3, confirm and lock (12.11, #53, Miri) | Locking should feel like a start, chosen over several live demos. The 12-station ring is the hero: the coming months softly tinted in the category's color with their names around it, the first month larger with a soft glow; the icon and the skill's name inside (at most two lines, so nothing spills), the user's words under the ring, the number, conditions and plan as chips with icons. A gentle countdown to midnight on the 1st in the user's time zone (product clock), one sentence with the month's practice hours, a few soft particles. One card with the note ("until the 1st it can change; from then nobody can change it, not even the app's admins"), an "I'm in" switch that lights the whole year once, and "Lock it and let's go", which wakes up when the switch is on. After locking: a burst of color and "You're on your way!". The app's look stays (glass, background, the purple action); the category's color only on what belongs to the challenge, made from the icon's own two colors (`--cat-*` in `tokens.css`). Home shows the days left to confirm, then "Your goal is ready", then the locked goal, or an empty month in amber. Reduced motion: everything still |
| Reminders before an empty month (12.11, Miri, to decide with Odelya) | Bell reminders 7 and 3 days before the month and one more the day before, no more than that, at a sensible local hour, stopping once the goal is confirmed. Phone (push) notifications wanted; decided on 16.11 (next row). No email reminders |
| Phone notifications (16.11, #65, Miri and Odelya) | **Added to the scope.** Every notification always goes to the bell; it also goes to the phone only if the user allowed it. **How:** Web Push of our own: a web app manifest, a service worker, VAPID keys, a `push_subscriptions` table (the 16th) and an Edge Function that sends, called by the hourly scheduled job. Chosen over OneSignal (a third party holding device IDs and an outside script) and Firebase (a whole Google project, and on the web it is Web Push anyway). Free (Supabase quotas to verify). The common `web-push` library does not fit Edge Functions (Deno); a Web Crypto library such as PushForge is checked before committing. **Where:** the permission is asked at a moment that means something, after "goal confirmed" in step 3 ("Want a reminder on your phone?"), never on page load; settings > notifications get a "phone notifications" switch and a choice per type. **Default to the phone:** reminders only (7, 3 and 1 day before an empty month, and logging in the last three days); follows and cheers stay in the bell unless the user chooses otherwise. **iPhone:** push works only after "Add to Home Screen" (iOS 16.4 and up), so the app explains how. **When:** sprint 5, together with the bell and the scheduled jobs, ready for the beta on 26.11; if sprint 5 is too full it moves to sprint 6 and reminders are bell-only until then |
| Alpha check (13.11, #54) | The step 3 button says what happens now: "Confirm. It locks on <date>" (the lock itself is on the 1st, and until then a change cancels the confirmation). Home, confirmed before the 1st: "You can change it until <the day before>. On <the 1st> it locks." The button on the home card is solid white on the gradient, readable in light and dark |
| Practice logs, weekly check-ins and the automatic result (16.11, #67, Miri and Odelya) | A log needs a date and minutes; the measured value, a tick per goal condition and a private note (up to 500 characters) are optional, since not every session is an attempt at the goal. A done-or-not goal ticks "I did it" instead of a number; a streak goal is counted by the database from the days with a log (in a row or in total), never typed. Logs only for a confirmed goal (an empty month takes none), for days of its month up to today, until the end of the day after the month ends; then no new logs, edits or deletes. No limit per day, each log is one session. The result is recalculated on every change while the window is open: "reached" as soon as one log met the number (lower is better for units marked so, such as time) and every condition, and open again if that log goes. An hourly job (`pg_cron`, `private.close_months()`) writes "not reached" once a confirmed month closes, on the product clock. Weekly check-in: Sunday to Saturday in the user's time zone, one per week, open from its Friday to the end of the Tuesday after; a feeling 1 to 5 and two optional private notes (what helped, what got in the way, up to 300 characters); sessions and hours come from the logs. The private notes are the user's own, not communication between users |
| Logging a session, design and behavior (16.11, #69, Miri and Odelya) | Chosen over five live demos with Miri: quick to fill right after practice, and encouraging. **Two times:** the whole session (minutes, for the plan and the gap; chips for 15, 30, 45, 60 and the plan, or "Other" on a wheel) and, only if the user tried the challenge today, the attempt's result against the goal. **The result:** time and duration on wheels like a phone's clock (minutes and seconds, or hours and minutes), built in-house with no library and usable with the arrow keys; numbers typed; a done-or-not goal asks "Did you do it?"; a streak asks nothing. Each condition is a yes or no question. **Feedback while filling:** one plain sentence: the goal, a new best, how much is left ("a minute and 40 seconds faster"), or that the session is saved as usual and only a condition is missing. **Day:** today, yesterday, or another day of the month so far; on the 1st also the month before, whose window is still open. **After saving:** the goal reached for the first time gets the full celebration (a medal, a burst of color, a button); a new best or the week's plan completed get a short moment with their own icon (a bolt, a calendar with a check); any other session goes home, where the month ring celebrates it (#70). **Without a goal** the screen explains: no journey, before the start, or an empty month. **Colors:** the app's purple for actions and choices, the challenge's color only for what belongs to it (the icon, the feedback, the moments meet both). The button icon is a plus with a spark. **Wording:** a lower-is-harder goal reads "within 25 minutes" (תוך 25 דקות) everywhere, matching the database, where exactly the number counts as reached |
| Gap and tone (16.11, #68, Odelya) | **Planned up to today** = floor(sessions per week x days of the month that have ended / 7): only ended days count, so today is still open, and it is fair to a month that starts mid-week (whole weeks only would show the gap late). **Done** = every log of the month, two on one day are two sessions. **Gap** = planned minus done, never below 0. **Computed when read** (`public.station_pace()`, on the product clock), not stored on the station as schema decision 9 said: always current, so "once a day and on every log" needs no scheduled job; the jobs of sprint 5 call the same function. **Tone:** up to 1 gentle, 2 to 3 balanced, 4 or more firm; no message on the 1st, none once the month has ended, and none for an empty month or one not started. The wording is shown on home (#70) |
| Home (18.11, #70, Odelya) | **Before the 1st:** the setup card of #64 and #66, unchanged. **From the 1st, the current month** (not only the first), as in the responsive mockup: the goal with a ring of the month's best toward it (the target over the best for lower-is-harder; days counted for a streak; empty or full for done-or-not), which pops once after an ordinary session; days left; sessions done of planned so far; "your pace"; practice hours of the month's plan; the weekly check-in while it is open (Friday to Tuesday) and not sent; the 12 stations strip at the end. Two columns on a phone, four from 640. **Left out for now:** the aside (milestones and cohort, sprint 6), the daily bars, the greeting with a name. **Pace wording:** one per tone (section 6), with the plan's minutes in the balanced one; firm without the projection ("{{gap}} sessions missed. Time to practise today."), as there is no trend model; no gap in the success color; a reached goal says so; none on the 1st. **Empty month:** said plainly, "an empty month counts as not reached, next month is a fresh start". **On the 1st:** a line while last month can still be logged. **Practice timer:** sprint 5 |
| Motion, a livelier app (18.11, Odelya) | Home felt static. Five ideas, built and judged one at a time, everything still for reduced motion, no confetti, points or streaks. **1. Entering (kept, #79):** on every screen the parts come in one after another (60ms apart, a slight spring), rings and bars fill, numbers count up; the frames wrap each screen in `.screen`, a screen with its own entrance says `data-motion="own"`. **2. Breathing background (kept, #80):** the three blobs drift and change shape, each on its own rhythm (11, 14, 17s, halved after a first look); performance on a real phone to verify. **3. Glass that responds (cancelled, #81):** a light following the pointer and glass buttons lifting; not kept after a look. **4. The screen responds to the month (#82):** this month's station pulses on the strip, the pace card shimmers sea blue on track and warms gold with a gap, after a session the ring fills from where it last stood and the sessions number bumps, a reached goal's ring glows in the goal's gradient. **5. Small details** (loading skeletons, screen transitions, living icons): not now, Odelya stopped after idea 4 (18.11); can come back later |
| Home follows Miri's demo 5 (18.11, Odelya, at Miri's request) | The top of home is built to match "demo log practice 5", chosen by Miri and Odelya on 16.11: the challenge with its category icon and "month · goal"; the month as a ring of days (practised, today, still to come; a gold ring for sessions after the goal was reached) with this week's sessions against the plan in the middle and one line under it; the road from the month's first result to the goal's flag, with the best on it; the practice timer (its start kept on the device; "I'm done" opens the log with its minutes); "I practised today"; after a session a dot flies to today, the ring glows and the number bumps; soft particles in the category's color. This replaces two choices made earlier that day (the ring of the best toward the goal; the timer in sprint 5) and the days-left and sessions cards. Under it: the pace, hours, check-in and the 12 months. **Each width its own layout (Miri):** phone one column; tablet the ring beside the record, timer and button, the cards two by two; desktop a wider page (`--content-wide`, 1120px) with the month in two columns and a side column for the cards |
| Journey page (20.11, #72, Odelya) | The 12 stations with their state: reached, not reached, this month (it pulses), waiting for its result (the month has ended and its window is still open), planned, empty month, not chosen yet. The month opened first is this month (before the journey the first, after it the last). The month opened shows its challenge, goal, state and numbers (sessions, best). **A future month without a challenge** says it is chosen later; no button, as choosing the next challenge is sprint 5. **The calendar** runs Sunday to Saturday; a day up to today can be opened, and today is open first. **The day opened** lists its sessions: minutes, result, conditions met and the private note (Miri's idea of 19.11, a personal log; the note keeps its own direction). **Each width its own layout:** phone, the stations four in a row and everything below; tablet, the twelve in one row, the month beside its calendar, the day below; desktop, a wider page, the stations (with skill names) and the month beside the calendar and the day |
| Home on a desktop, the log over home, and a challenge in the other language (19.11, Miri) | **Desktop home is a bento**, chosen over a wide hero card and a side path: the ring tall on one side; beside it the record across two columns, then the timer and the pace, then "I practised today" and the practice hours on one line; the check-in and the 12 months across the whole width, the months as a path of joined stations. Wider gaps so the page breathes. **The log opens over home**: a sheet from the bottom on a phone, a dialog in the middle from 640px, with light and dark and close in its bar; Escape or a tap outside closes it. **The pace line** "30 minutes today closes it" became "makes it smaller" (one session does not close a gap of several). **A challenge in the other language (option C):** the title comes from the library, which has both languages, and the user's own words stay as she wrote them, in quotes beside it; never machine-translated (no third party gets her words). Language stays in settings only, while light and dark is on every screen |
| Hebrew in the month's ring (21.11, Odelya, from her iPhone) | No letter-spacing on SVG text: in Safari it turns off right-to-left order ("השבוע" read reversed). A frosted bottom bar with a fade under it was tried the same day and not kept: Odelya prefers the clear glass bar as it was |
| Before the beta (23.11, Odelya, #91) | **Show the password:** an eye button in every password field (sign-in, sign-up, reset), one name ("Show password") with a pressed state; it follows the field's direction. **Feedback to the developers:** a card in settings: the kind (something broke, an idea, something else), up to 1000 characters, and the screen the user came from and the language go with it. A new table `feedback`: a user writes her own and cannot read it back, admins read it (in the Supabase dashboard until sprint 7), 5 a day (24 hours back, by the app's clock). **Invite friends:** a card on the profile page that opens the phone's share sheet with a short line and this environment's address; without one, the link is copied, or shown to copy by hand. Nothing is stored. **Goal setup step 2:** the intro no longer names the skill ("Turn your challenge into a goal..."), and the unit is chosen with chips like the measure. **The test clock** is read again when the tab regains focus |
| The gold ring on home (23.11, Odelya) | Stays as built: the ring's circles are days, and only days after the day the goal was reached wear gold. Another session on the reaching day itself does not turn that day gold |
| Home in an empty month: last month (20.11, Odelya, found in the month end to end check) | An empty month left home with only its explanation and the 12 months. Now it also shows last month: on the 1st, while its sessions can still be logged, its challenge, goal, sessions and best, "waiting for its result" and a button to log a session for it; after that, its result (reached or not) for the rest of the month. On the strip, a past month without a result yet reads "waiting for its result". A light challenge for the empty month and choosing the next challenge stay in sprint 5 (rule 7) |
| Weekly check-in screen (17.11 design, 19.11 build, #71, Miri) | One screen, chosen over a card-by-card story (tiring every week) and a dial. **The week:** seven days, the practised ones lit in the category color, and the sessions against the plan and the hours, counted from the logs. **The feeling:** five drawn weathers, storm to sun, in the app's purple (the sun turns slowly); before choosing, "Pick one. There's no wrong answer."; after, a warm line that does not presume (hard: "Weeks like this happen to everyone. Well done for stopping to check how it went."). **What helped and what got in the way:** shortcuts, or the user's own words, which become a chosen shortcut with a small amber bin; stored as one text each, joined with " · " (up to 300). The feeling is the only required answer, and saving without it says so. **After saving:** a ring fills to sessions against the plan, a title that is kind to a hard week, then home. Midweek the screen says when it opens; after it is done, it says so. Phone: one column; from 640px the week and the feeling beside the notes |
| When the weekly check-in opens (decided 22.11, Miri and Odelya, #86) | **From the week's Thursday morning to the end of its Saturday (motzaei Shabbat)**, all within the same week, in the user's time zone. Some practise only until Thursday, and Friday and Saturday are their days off. Replaces Friday to the Tuesday after (#67). Weighed: the whole week Sunday to Saturday (a Monday answer sums up a week that has barely started), Friday to Saturday (short). The database checks it (migration of 22.11); home shows the card from Thursday, "open until" Saturday, and after sending, "you can change it until Saturday night" |
| A code in the sign-up email, and a skip on the story (29.11, Miri and Odelya, #103) | **The sign-up email carries a 6-digit code** typed in the window where the user signed up, so it works whichever device reads the email (a link opened on the phone left the computer waiting). Six boxes: the cursor moves on, a pasted code fills them all, the phone can offer it, it checks itself on the sixth digit; a wrong code says so plainly. The email shows the code large and, below it, a link for the same device. Valid one hour (Supabase OTP, 6 digits). **The story gets a quiet "Skip" at the top corner**, straight to the ending and "Your turn"; replaces "no skip" of 4.11 |
| Sprint 5 review and sprint 6 planning (29.11, Odelya and Miri) | **Scope until the feature freeze,** by what beta testers meet in December: sprint 6 is the bell and reminders, choosing the next challenge (needed by about 24.12) and phone notifications (#73, kept in sprint 6 knowing it is more work than usual); sprint 7 starts with the month summary (needed on 1.1). Conditions of the user's own wait until after launch. **Supabase Pro: not yet,** until the number of users justifies paying; backups stay in sprint 8. **Log on time:** one bell reminder, two days before the month's last day (28 to 31 day months make fixed dates miss), replacing the three reminders of rule 7 |
| Terms for the beta (29.11, Odelya and Miri, #100) | Contact `team@twelvegoals.app` (Cloudflare Email Routing). **No minimum age.** The operators are Miri and Odelya as private individuals until there is a company (to verify with a lawyer before launch). No mention of Max Deutsch. Sentry and Cloudflare Web Analytics are listed, since they are turned on before the policy is published (#105) |
| Where the terms live (2.12, Odelya, #100) | **In the locale files** (`legal.*` in `he.json` and `en.json`), section by section, so the translation check keeps Hebrew and English alike; the order of the sections lives in `TermsPage.tsx`. Chosen over Markdown files with a new library (easier to edit, no parity check) and text written in components. Published on 3.12 as `TERMS_VERSION = beta-2026-12`: everyone accepts again on the next sign-in. The text promises nothing not yet built: deletion is by email to `team@twelvegoals.app` until settings has it, and sharing is described as coming |
| Error reports and analytics (30.11, Odelya, #105) | **Sentry, free plan** (5,000 errors a month, 30 days, one user): one account; new-error alerts by email to both partners. **Production only.** Sent: the error, where in the code, the screen's path (no query string or hash), the browser, the release (commit). **Never sent:** who the user is (no email, name, id or IP), cookies, headers, request bodies, console lines, or what she wrote; no session replay, no tracing. **Cloudflare Web Analytics:** on, free, no personal data (per Cloudflare). The CSP allows its beacon |
| The bell (28.11 Odelya, confirmed 29.11 with Miri; built 2.12 and 3.12, #92) | **Stored:** a type and its parameters, never text, so it reads in the user's current language; a key per notification so the hourly job never adds one twice. **Sent:** 19:00 in the user's time zone. **Types now:** the check-in is open (Thursday), and the reminders of #93; month summary, suggestions, follows and cheers come with their screens. **Kept 90 days.** **The bell:** a round glass button beside light and dark, a badge with the unread count (9+ above 9; screen readers hear "Notifications, 3 new"), which sways gently while something is new. **The list (3.12, Miri, option A2 of four in a demo):** small glass tiles with room between them, grouped "Today" and "Earlier", a round icon per type that glows and pulses while new; weighed: one glass sheet with rows, a timeline (pretty, but a notification is not a story over time), glass bubbles, the newest as a large card. **Opening it** marks everything read; the ones that were new keep the pulse, a glowing dot and bold words until it closes. **Phone (below 640):** a full screen of frosted glass with a way back. **Tablet and desktop:** a glass panel under the bell, closed by a click outside or Escape. Each notification leads to its screen (the check-in, log practice; an empty month to choosing its challenge, #94; until 13.12 it led to the journey). Nothing yet: "All quiet here" |
| Reminders on the bell (28.11 Odelya, 29.11 with Miri; built 3.12, #93) | At 19:00 local time. **A month without a confirmed goal:** 7, 3 and 1 days before it starts, stopping once the goal is confirmed. **A month with a goal:** one "log on time" reminder two days before its last day (December: the 29th; February: the 26th). **Not sent once the goal is reached** (nothing left to log for; Claude's suggestion of 3.12, to confirm in review). Wording on #93; each names its month in the user's language |
| Choosing the next challenge (6.12, Odelya, #94) | **Only the next month,** chosen at any time during the current month. **The same three steps** as the first goal: they work on the journey's first month before it starts, then on the next month, and name it ("One skill for January", "Station 2 of your journey"). **Home:** a line at the top for the last 7 days before the month starts, to choose its challenge or change the ready one; the journey page has the same link on that month. **Rule 5:** step 2 suggests raising the bar once this month's goal is reached; before a result there is no hint. **Phone notifications (#73) move to sprint 7** |
| A hint on the code screen (13.12, Miri and Odelya, #112) | A quiet line for everyone: "Already signed up before? Sign in", linking to sign-in. Someone who signs up again gets no email (Supabase sends none, so sign-up reveals nothing), and waited for a code that never came. Weighed: saying the email is registered (reveals which addresses exist), nothing. Built with settings (#121) |
| The social part for launch (13.12, Miri and Odelya, #126) | **A slim version: the cohort page only,** aggregate numbers with no names, after the rest of sprint 7 if there is room, otherwise after launch. Follows, the milestone feed and cheers: after launch. Weighed: everything after launch, the full version (at least 4 to 5 days). **The Milestones tab** stays at launch with a friendly "coming soon" and a small drawing, rather than hidden |
| Addressing the user in Hebrew (13.12, Miri and Odelya, #95) | **Three choices:** feminine, masculine, or neutral, the default. **Asked** in the profile step after the tour ("באיזו לשון לפנות?", with an example under each choice), changed later in settings (#121). **Stored** in `profiles.addressed_as` (female, male, or null for neutral) so it follows the user to every device. **Built** as small Hebrew override files (`src/locales/gender/he.female.json`, `he.male.json`) layered over the neutral Hebrew: a sentence missing from them falls back to neutral, so a user never sees two versions. The i18n check makes sure every override matches a Hebrew key and keeps its placeholders. English is unchanged. Weighed: i18next context on every key (heavier, touches every sentence), neutral only (as before) |
| Settings (15.12, Miri, #121) | **Layout:** option A of a demo of three (glass cards by topic, with option B's ring on top); weighed: a profile card with tiles that open a sheet, and a list with a live preview. **Cards:** the user's name in the journey's 12-station ring, with where the journey stands; language and look (light, dark or the device's, each with a small picture of itself); the form of address, with a speech bubble that says how it sounds; privacy (the two choices of the profile step); notifications; the account (sign-out; deletion with #122); feedback. **Notifications:** nothing to turn off yet, as every notification always goes to the bell (16.11); the phone's choices come with #73. **Saving:** each choice at once, with a small "Saved"; the language also goes to the profile, for emails and phone notifications. **Desktop and tablet:** the cards flow into two columns of nearly equal height, with no hole under a short card (Miri: desktop pages must not look stuck, with gaps under cards) |
| The month summary (15.12, Odelya, #120) | **When:** ready once the month has ended and its result is set: on the 1st when the goal was reached, on the 2nd when it was not (its logging window closes at the end of the 1st, rule 4). An empty month has no summary. **Where:** a page of its own per month (`/journey/month/N`), reached from a line on home during the month's first week, from the month on the journey page, from last month's card in an empty month, and from the bell; it can be opened again at any time, ready for year end and history (#124). **What:** the goal and its result (and the day it was reached), sessions against the plan, practice hours against the plan, days practiced, the best result against the goal (not for done-or-not and streak goals), and week by week the feeling with what helped and what got in the way, in the user's own words (only she sees them). The 12 stations sit at the top as a small ring with this month lit. **Bell:** "the month summary is ready", at 19:00 on the day it is ready, once; a run missed within the 7 days after the month is caught up, never later. Weighed: always on the 2nd (simpler, but a reached month waits a day for nothing), on the 1st with a provisional result (confusing if it changes), a one-time pop-up on home (cannot be reopened), and leaving out the check-in words (shorter, but they are the heart of looking back) |
| Account deletion (17.12, Odelya, #122) | **Closing:** in settings, on the Account card, a confirmation that says what is deleted and the date, then one button; no password or username asked, since it can be restored for 14 days (and Google accounts have no password). Closing signs out every other device. **A closed account** sees only one screen: "Your account is closed", the deletion date, "Restore my account" and sign-out. **Signing in alone does not restore** (rule 11 made explicit): a habitual sign-in, or a device left signed in, cannot cancel a deletion by mistake. No bell notifications while closed. **Deleting:** an hourly job (`private.delete_closed_accounts`, at :09) deletes the user from `auth.users` 14 days after closing, and every table of hers goes with it; a skill she suggested stays in the library without her name. **Emails** (closing, restored, deleted; 17.12, second step): the database itself calls the Edge Function `account-email` (pg_net) from closing, restoring and the deletion job, so all three go the same way and the last one, which only the job knows about, still carries the address; the function checks a shared secret and sends with Resend in the user's language. The function's address and the secret live in Vault, the Resend key in the function's secrets, set by hand on each project and never in the repo; without them nothing is sent. Weighed: the app calls the function (the deletion email would still need the database), Database Webhooks in the dashboard (the same pg_net, but outside the repo). The same path serves phone notifications (#73). **The terms:** the deletion paragraph now says "in settings"; the text and its date changed (17.12) without a new `TERMS_VERSION`, since the change is in the user's favor. Weighed: signing in restores at once (the rule's wording; easy to cancel by mistake), typing the username to confirm, the password (none for Google), an Edge Function with the admin API for the deletion (official, but more pieces), no emails at launch, a new terms version (everyone accepts again) |
| The admin screen (18.12, Miri and Odelya, #123) | **Layout:** option C of a demo of three: the suggestions as a queue, one card at a time (publish, already in the library, reject, later), "all done" when empty; feedback beside it with a filter by type and "handled"; the whole library below, its rows filling every line. Desktop: the queue and the feedback side by side at the same height, a long feedback list scrolling inside its card, so no empty area. **Nothing deferred** (Miri and Odelya, 18.12: everything that can be built before launch is built). **The library:** admins edit names, descriptions, category, the light flag and the default goal, and may hide a skill (`hidden`): it is no longer offered, and whoever chose it keeps it. Never deleted. **Merging:** the suggestion is marked merged (`merged_into`, a published skill only); the suggester's goal does not change (a locked goal never does). **Bell:** a new suggestion notifies every admin at once (`skill_suggested`), except the admin who suggested it. **Admins:** Miri and Odelya, added by hand in each project; no screen for managing admins. **A skill stays readable** to every user whose journey uses it, whatever its status |
| Month summary redesign (15.12 Miri and Odelya; details 18.12 Odelya, #136) | **Option D** of Miri's demo: the moment (the 12 stations with an arc that fills as far as the month got, a soft halo, "Achieved!" in the brand gradient, the goal against the result), the road to the goal (a chart), sessions, practice hours and practice days each with a bar against the plan, the month's weather (a sky a week; on a phone and tablet her words follow below, on a desktop each week holds its own), and the way on. Desktop: the moment and its numbers beside the chart, the weather across, cards keep their own height. **The chart:** our own SVG, no chart library (1A; nothing added to the bundle, full control of RTL, tokens and motion). Time runs from the start side, so right to left in Hebrew. A goal with a number draws each day's best result, all sessions included, and a circle pops on the day the goal was reached with every condition (3A); a lower-is-harder unit comes down to the goal. A streak draws the days counted so far. Done or not has the month's days as a small calendar instead (2A). **A month not reached** has the same shape in amber, never red: the arc fills as far as it got, "Not this time", the goal against the best (4A). The line draws itself, the circle pops, numbers count up; reduced motion shows the end state. Weighed: a chart library (Recharts, heavier, harder to style), only the qualifying sessions on the line (often nearly empty), no chart for done or not, a simpler card for a month not reached |
| Phone notifications, how (20.12, Odelya, #73) | **Sending:** a trigger on every new notification calls the Edge Function `push` through `pg_net`, the same path as the account emails, so the hourly job's reminders and notifications made at once go the same way; its address and a shared secret are in Vault (`push_url`, `push_secret`). **Library:** PushForge (`@pushforge/builder`, MIT, no dependencies, Web Crypto), checked on 20.12; `web-push` relies on Node and writing the encryption ourselves was rejected. **Service worker:** our own small `public/sw.js` that only shows the notification and opens the app on a tap; `vite-plugin-pwa` was rejected (offline mode is out of scope). **Devices:** `push_subscriptions` (endpoint unique, keys, `last_used_at`; a device moves to whoever allows it on it; at most 10 per user); a device the push service no longer knows (404 or 410) is deleted when the function reports it. Signing out stops the device. **Kinds:** a column `profiles.push_types` (reminders by default; the check-in, the month summary, skill suggestions for admins), chosen over a separate table or a choice per device. **Keys:** VAPID per environment; the private key is a Supabase secret, the public key a Cloudflare variable (`VITE_VAPID_PUBLIC_KEY`). **Icon:** our own, the 12-station ring on the brand gradient, until a designed one. **Hour:** as the bell (19:00 local); the phone gets it when the bell does. Free (push services are free; Supabase quotas to verify) |
| Sprint 7 review and sprint 8 planning (20.12, Odelya and Miri) | **Feature freeze now** (option A of two). Sprint 7 ran 6.12 to 20.12 because of Hanukkah. The month summary redesign (#136) and phone notifications (#73) were already built and stay. **After launch:** year end and history (#124), a light challenge for an empty month (#125), the social part (#126, replaces the slim version decided 13.12), the story animation (#43), conditions of the user's own (#127), and the desktop redesign (#134 gets only flowing columns now). Why: the first cohort ends its year only in December 2027, the cohort page has no data on 1.1, and option B left three days for fixes and security instead of two weeks. **Split until launch:** Miri reviews #140 and #141, flowing desktop columns (#134), an accessibility pass, splitting the bundle (#47). Odelya sets up phone notifications on staging, a security review of RLS and grants, nightly backups, uptime monitoring. Together: payment decisions and production preparation. Joint check on Friday 25.12 (26.12 is Saturday), production release 29.12, launch 31.12. Summary page: https://claude.ai/artifact/FDf7L96V8AmehsHHHpuqmN |
| Splitting the JavaScript (21.12, Miri, #47) | **Option B of three:** each screen is its own file, loaded when first opened (React Router `lazy`), and once the first screen is up the rest load quietly in the background when the browser is idle (not on a connection that asked to save data). **Target:** the main file under 500 kB, so the build warning stays at its default. **Measured** (production build, slow 4G and a 4x slower CPU, three runs): main file 1,043 kB to 365 kB; JavaScript before sign-in is ready 1,019 kB to 829 kB; sign-in ready about 4.1 s to 3.4 s. The rest is Supabase (266 kB) and zod (104 kB), which sign-in needs anyway. |
| Security review (21.12 review, 22.12 fixes, Odelya, #143) | **Option A of three:** fix five of six findings in one `fix/` PR. A closed account writes nothing (restrictive policies on every table a user writes to, through `public.account_is_open()`; her settings, signing out and restoring stay open). Skill suggestions: at most 5 a day, with dates set by the database and no merge from the client. A device address must belong to a known push service (Google, Mozilla, Apple, Microsoft; other browsers to verify). `Strict-Transport-Security` for a year, without subdomains. **Accepted:** a known device address can move to another user (it is a long secret URL). The full findings are on #143. |
| Bilingual content in the database | A column per language (section 12) |
| Database schema | Migrations in the repo via the Supabase CLI. Applied manually now, automatically (GitHub Action) before launch |
| Secrets | `.env.example` in the repo, `.env.local` local and ignored. Secrets in GitHub and Cloudflare |
| PR checks | Every PR: types, ESLint, Vitest, translation parity, build. Playwright only on PRs to `main` and manually. Quota: 2,000 minutes a month for a private repo (checked in GitHub docs) |
| Code formatting | Prettier on save in VS Code, no pre-commit hooks |
| Test location | Unit tests next to the file (`*.test.ts`), Playwright in `e2e/` |

**Way of working:** phases and gates from the spec as the outer frame, and inside them Scrum-lite with XP practices:
1. One-week sprint: short planning at the start, a demo on staging at the end, a 10-minute retro.
2. Board on GitHub Projects (Todo, In Progress, In Review, Done). An issue per task, a branch and PR per issue.
3. TDD for product rules in `src/domain/` (lock, blocks, gap, tone, time zone).
4. Definition of done: tests pass, Hebrew and English, RTL, three screen widths, approval from the other partner, deployed to staging.
5. Each sprint marks what is deferred if we fall behind, to protect the launch date.
6. **Equal split (24.10):** the partners alternate days as driver and reviewer (see `CLAUDE.md`). A PR opened on one partner's day is approved by the other on the next day. Manual setup tasks are split evenly.

## 12. Database schema (decided 24.10.2026)

The full proposal, with the options considered: the schema document (link in section 13). Migrations are written from sprint 1, each in its own PR with tests. Any change found necessary along the way is presented as a consultation.

**15 tables in five areas** (16 from 16.11: `push_subscriptions`, in System, for phone notifications):

| Area | Tables |
| --- | --- |
| Users and account | `profiles`, `admins`, `terms_acceptances` |
| Library | `skill_categories`, `skills`, `units` |
| Journey | `journeys`, `stations`, `practice_logs`, `weekly_checkins` |
| Community | `follows`, `milestones`, `cheers` |
| System | `notifications`, `email_log` |

`journal_media` was removed together with photos and recordings.

| # | Topic | Decision |
| --- | --- | --- |
| 1 | Bilingual text | A separate column per language (`name_he`, `name_en`) |
| 2 | Row ID | UUID |
| 3 | Admins | Separate `admins` table |
| 4 | Goal location | Inside the station row. Empty month = station without a goal |
| 5 | Goal conditions | List of codes + an audience size column |
| 6 | "Same goal" | A key column computed automatically from every part of the goal |
| 7 | Lock enforcement | A database trigger that applies to everyone, admins included |
| 8 | Repeat blocks | Computed from history on every check, no table |
| 9 | Gap and tone | Computed when read by `public.station_pace()` (changed 16.11, #68: always current, no daily job) |
| 10 | Time zone | Active and pending in the profile, pending takes effect on the 1st of next month |
| 11 | Cohort | Derived automatically from the journey start month, computed when the page opens, percentages only from 5 participants up |
| 12 | Profile privacy | Chosen during the tour and profile setup. "Private" preselected |
| 13 | Account deletion | "Closed" flag and automatic permanent deletion after 14 days, cascading |
| 14 | Photos and recordings | Not in the first version |

**Closed questions:**

- **Goal not confirmed by the 1st:** the month stays empty.
- **Result:** automatic from the logs, with one day to complete logging and reminders in the last three days (section 2, rules 4 and 7). Each log has a tick for every goal condition.
- **Unique username:** already in the first version.
- **Report and block:** not needed. There is no free-form content between users, and each user chooses her profile's privacy.
- **Monthly journal:** to be discussed in the design phase.

## 13. Links (latest versions)

| Document | Link |
| --- | --- |
| Twelve spec (document) | https://claude.ai/code/artifact/27e37036-5af2-406c-bcc7-49ef052a88a6 |
| Responsive mockups, 26 screens (design 2.0 and current scope, 9.11) | https://claude.ai/artifact/LzYXKhx2PwC3ga3mbbRyST |
| Design system 2.0 (9.11) | https://claude.ai/artifact/56yX8kgqGNYteCkh4pBohB |
| User flows, 17 flows | https://claude.ai/artifact/1h3JPnopFBu3fvzcZCgLro |
| Technical infrastructure | https://claude.ai/artifact/2Z3r8wX1VYuAsMXdF7xHjz |
| First mobile mockups | https://claude.ai/artifact/HDseht3WUDa8Ej6PwQAzsw |
| Mobile sign-up and journey setup mockups (replaced on 9.11 by the responsive mockups, kept for history) | https://claude.ai/artifact/U9CZCbAV3hEVn8D8PSpt2K |
| Architecture guide (why we chose each decision) | https://claude.ai/artifact/WY4zHrPcVKX2gmEEuqvBKc |
| Schema document (proposal and options, before the decisions) | https://claude.ai/artifact/EX1cPB6j9YcViYZYE8M4yC |

Word file of the spec: `twelve-spec.docx` in this folder (version before the social parts were removed).
