# Twelve

A community platform for the "12 skills in 12 months" challenge, inspired by Max Deutsch's Month to Master (independent, not affiliated with him). A user builds a journey of 12 stations, one skill per month with a measurable goal locked in advance, logs practice sessions and checks in weekly. Full details in `DECISIONS.md`.

## How we work (binding rules)

- **Language:** the partners speak Hebrew. Talk to them in Hebrew, in the feminine form. Everything written in the repo and on GitHub (docs, code, comments, commits, PRs, issues, labels, board) is in English. The app itself is fully bilingual (Hebrew and English).
- **Team:** two partners with equal professional standing. Claude writes most of the code. They run, deploy and approve.
- **Iron rule:** anything that is engineering, architecture, design patterns, or anything other than writing the code itself is not decided without consultation. Consultation = explain the situation, present all options with pros, cons and cost, recommend, and wait for a decision. No new folder structure, library choice, database schema or pattern without it.
- **Scope:** build nothing outside the scope below. When in doubt, ask.
- **Costs:** we pay nothing for now. State the cost of every tool, and for future tools say when it is worth switching.
- **Truth:** never invent data, prices or quotas. Anything not verified is marked "to verify".

## Scope (updated 18.10.2026, second clarification; 24.10.2026)

**Removed for now:** challenge partners and mentors (invitations, automatic matching, partner reminders, partner card), and free-form communication between users: text comments, chat and messages. **Do not build them, and do not create tables, screens or notifications for them.**

**Kept as originally planned:** public or private profile, follows and follow requests (approve or reject, re-request after 7 days), a milestone feed with names (of people you follow), cheers with an aggregated notification, and follow and cheer notifications.

**Cohort page:** kept, but **aggregate data and statistics only**. No participant list and no names.

**In scope:** sign-up and sign-in (Google, and email and password, with blocking email verification), password reset, animated inspiration story, mandatory tour, journey and structured goal setup, goal lock, home, practice logging, weekly check-in, automatic gap and tone, journey timeline and calendar, month summary, repeat and block rules, choosing the next challenge, empty month and light-challenge reminder, year end and history, skill suggestions and the admin screen, bell notifications (system, follow, cheer, cohort), phone notifications (Web Push; added 16.11, see `DECISIONS.md`), settings (language, theme, notifications, privacy), account deletion with 14 days to restore, identical Hebrew and English, unique username. Photos and recordings in the journal: a later version. Videos: not before launch (24.10). No user reporting or blocking.

**Meaning of the removed "interaction" (per the founder):** free-form content one user writes to another (comments, chat). Structured actions like follows and cheers are not included.

## Approved stack for the first version

- **Language:** TypeScript (strict). **Site:** React + Vite, React Router, TanStack Query, react-hook-form + zod, CSS Modules with design system variables. **Translation:** react-i18next with en.json and he.json.
- **Backend:** Supabase free tier (Postgres, Auth, Storage, Realtime, Edge Functions, pg_cron). Row level security (RLS) on every table.
- **Hosting:** Cloudflare Pages (pages.dev for now). **Email:** Resend, only for verification, reset, admins and deletion. **Phone notifications:** Web Push of our own (VAPID keys, a service worker, sent from an Edge Function), no third-party push service. **Monitoring:** Sentry, UptimeRobot, Cloudflare Web Analytics. **Tests:** Vitest and Playwright.
- **Environments:** local, staging and production. Free Supabase allows only two projects, so local development works against the staging project.
- **Git:** `main` = production, `develop` = staging, a branch per task, a pull request with automated checks and the other partner's approval. VS Code with shared extensions and settings in `.vscode`.

## Product rules the code must enforce

1. **Journey:** 12 stations, one month each. Always starts on the 1st of next month (in the user's time zone), even for someone who signs up mid-month.
2. **Structured goal, not free text:** challenge, metric type (time, count, duration, distance, score, weight, pace, streak days, done or not), number, unit, conditions (in one go, no mistakes, no help, in front of a witness, in front of an audience of at least N people).
3. **Lock:** on the 1st of the month, not editable, not even by admins. Before that the user confirms explicitly.
4. **Result:** automatic from the logs, against the locked goal: achieved when one session in the month met the number and every condition (conditions are ticked on each log). "Achieved" shows immediately. Logs can be completed until one day after the month ends, then the result locks. A goal not confirmed by the 1st = empty month.
5. **Blocks:** "same goal" = same key (skill, metric, number, unit, conditions). An achieved goal is blocked for 12 months from the month it was achieved (no January reset). A goal not achieved: allowed again only after a one-month gap. The same skill at a different level is a new challenge (harder after success, easier after failure).
6. **Gap and tone:** gap = sessions planned up to today minus sessions done. Up to 1: gentle. 2 to 3: balanced. 4 or more: firm. No message on the first day. Calculated once a day and on every log.
7. **Empty month:** allowed, counts as not achieved. Light-challenge reminder a week before month end and again three days before. In a month with a goal: reminders to log on time in the last three days.
8. **Time zone:** per user, detected silently from the browser (identifier only, no location). A change mid-month takes effect next month. Scheduled jobs run hourly and check each user's local clock.
9. **Skill suggestions:** a user who defines a new skill continues immediately. Admins are notified. Publishing to the library is blocked until name and description exist in Hebrew and English.
10. **Admins:** per-account permission, admin screen reached through settings.
11. **Account deletion:** closed immediately, 14 days to restore, then everything is permanently deleted.
12. **Languages:** Hebrew and English are identical. Every translation key exists in both languages (automated check). Both-language fields are required in data created by users and admins.

## Design and accessibility

- Source of truth: the design system 2.0 (link in `DECISIONS.md`), decided 9.11: option 6 with glassmorphism. Purple brand `#5B3FD9` with a gradient for the primary action and progress, sea blue for success, amber gold for a gap (never red; colors changed 10.11 by both partners). In code use role names (`--brand`, `--grad-brand`, `--glass`...), never raw values.
- Plus Jakarta Sans for English, Rubik for Hebrew (Plus Jakarta Sans has no Hebrew, to verify). Numbers in the text font, weight 800, tabular. Minimum 12px. Glass surfaces (cards, bars, inputs) over a background of three color blobs, radius 18 to 26, with a solid fallback for reduced transparency. The 12-station ring is the recurring motif. No points, streaks or emoji.
- Touch targets: 44px for primary actions, 36px for secondary. Visible 2px focus. No disabled state: keep it active and show the reason. Hover and pressed states are defined in the design system. Reduced motion for those who ask.
- Layout by container queries: below 640, 640 to 1023, 1024 and up. RTL: logical properties only (`inset-inline`, `margin-inline`), arrows flip, numbers and times direction-isolated.

## Current status and next step

- Spec, mockups, design system, flows and infrastructure are ready (links in `DECISIONS.md`).
- **The code skeleton exists in `develop` (19-20.10):** Vite + React 19 + TypeScript 6 (not 7: typescript-eslint supports up to 6.0), React Router 8, TanStack Query, design tokens (`src/styles/tokens.css`), self-hosted fonts (@fontsource), i18n with a parity check, CI on GitHub Actions, Supabase client (`src/shared/lib/supabase.ts`).
- **Supabase:** `twelve-staging` and `twelve-prod`, both in `eu-central-1`. Schema changes only through `supabase/migrations`. New tables are not exposed automatically (explicit GRANT needed) and RLS is enabled automatically (first migration).
- **Driver rotation (24.10, days swapped from sprint 3 on 7.11):** work is split equally. The partners alternate days: one drives Claude (answers, decides, does manual setup, runs commands), the other reviews and approves. Miri drives Sunday, Tuesday, Thursday; Odelya drives Monday, Wednesday, Friday. Saturday off. Sprint review, retro and planning together on Sunday morning.
- **PRs:** a PR is opened from the driver's account, and the other partner is added as reviewer (`OdelyaGil` or `MiriYaakobi`; check with `gh api user`). An author cannot approve her own PR. Every PR body includes `Closes #N`. Merge only with "Create a merge commit".
- **Target date:** launch by 31.12.2026, and the first real cohort starts on 1.1.2027.
- **Repo:** private on GitHub in the `TwelveGoals` org (`TwelveGoals/TWELVE`). Both partners are owners.
- **Architecture and way of working approved on 18.10** (section 11 in `DECISIONS.md`): folder structure, branches, tests, and Scrum-lite with XP in one-week sprints. No branch protection (free private repo): Claude never merges a PR itself.
- **Phase 0 done (24.10):** Cloudflare Pages live, database schema decided (section 12 in `DECISIONS.md`: 15 tables, 16 with `push_subscriptions` from 16.11), work plan updated (section 9): 10 sprints, test clock on staging, alpha 14.11, beta on production 26.11, feature freeze 13.12, launch 31.12.
- **Board:** GitHub Projects "Twelve" (org project 1). Each sprint is a milestone. Sprint 1 issues: #10 to #15.
- The updated plan is in `DECISIONS.md` section 9 (the plan in the spec is outdated).
