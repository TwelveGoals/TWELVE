<div align="center">

<img src="public/icons/icon-512.png" alt="Twelve logo: a ring of twelve dots" width="96">

# Twelve

**Twelve helps you learn 12 skills in 12 months: one measurable goal a month, locked on the 1st.**

[עברית](README.he.md) · [Open the live site](https://twelvegoals.app)

[![CI](https://github.com/TwelveGoals/TWELVE/actions/workflows/ci.yml/badge.svg?branch=develop)](https://github.com/TwelveGoals/TWELVE/actions/workflows/ci.yml)
[![Node.js 24](https://img.shields.io/badge/Node.js-24-5B3FD9)](.nvmrc)
[![TypeScript 6](https://img.shields.io/badge/TypeScript-6-5B3FD9)](package.json)

<img src="docs/images/home-desktop.webp" alt="Home screen in December: a handstand goal of 30 seconds, a ring with the days practiced, the best result so far and the 12 months of the journey" width="820">

</div>

**Contents:** [Why Twelve](#why-twelve) · [How it works](#how-it-works) · [Features](#features) · [Screenshots](#screenshots) · [Tech stack](#tech-stack) · [Getting started](#getting-started) · [Development](#development) · [Documentation](#documentation)

## Why Twelve

"Learn guitar" is easy to say and hard to finish: it has no number and no end date. Twelve turns a wish like that into one goal you can measure, gives it one month, and shows you where you stand along the way.

The idea is inspired by Max Deutsch's _Month to Master_. Twelve is an independent project and is not affiliated with him.

## How it works

1. **Start a journey.** It has 12 stations, one per month, and begins on the 1st of next month.
2. **Set a measurable goal.** For example: solve a Rubik's cube within 60 seconds, with no help. You can change it until the month begins. On the 1st it locks, for everyone.
3. **Log your practice.** Add the time you spent and, if you tried the challenge, your result.
4. **Check in once a week.** Say how the week felt, what helped and what got in the way.
5. **See the month summary.** The logs decide whether the goal was reached. Then you choose the next challenge.

## Features

- **Know exactly what you are aiming for.** Goals have a number, a unit and optional conditions, such as "in one go" or "in front of an audience".
- **Start without a blank page.** Pick from a library of 34 skills with suggested goals, or add a skill of your own.
- **Get a result you can trust.** It comes from your practice logs, not from a self-rating.
- **Catch a gap early.** Home compares your sessions with your plan and tells you when you fall behind.
- **Look back at each month.** A chart shows the road to the goal, next to your sessions, hours and weekly check-ins.
- **Get reminded where it suits you.** Reminders arrive in the app and, if you turn them on, on your phone.
- **Use it your way.** Full Hebrew (right to left) and English, in light and dark mode.

## Screenshots

All screenshots show a demo account.

<div align="center">

<img src="docs/images/journey-desktop.webp" alt="Journey screen: the 12 stations, the December handstand goal and a calendar of practice days" width="820">

**The journey.** The whole year: 12 stations, and a calendar of the days you practiced.

<img src="docs/images/month-summary-desktop-dark.webp" alt="Month summary in dark mode: the Rubik's cube goal achieved, a chart of results falling from 3:12 to 0:58, and the weekly check-ins" width="820">

**The month summary**, in dark mode. When a month ends, it shows whether the goal was reached and how you got there.

<img src="docs/images/goal-setup-mobile.webp" alt="Goal setup on a phone: metric, number, unit and conditions, with a preview of the goal" width="195">
<img src="docs/images/log-practice-mobile.webp" alt="Logging a practice session on a phone: the day, the time spent and whether the challenge was tried" width="195">
<img src="docs/images/home-mobile-hebrew.webp" alt="Home screen on a phone in Hebrew, laid out right to left" width="195">
<img src="docs/images/journey-mobile-dark.webp" alt="Journey screen on a phone in dark mode" width="195">

**On a phone:** setting a goal, logging practice, home in Hebrew, and the journey in dark mode.

</div>

## Tech stack

| Tool                                     | Role                                                                    |
| ---------------------------------------- | ----------------------------------------------------------------------- |
| React, Vite, TypeScript                  | The site                                                                |
| React Router, TanStack Query             | Navigation and server data                                              |
| react-hook-form, zod                     | Forms and validation                                                    |
| CSS Modules                              | Styling, with design tokens in `src/styles/tokens.css`                  |
| react-i18next                            | Hebrew and English                                                      |
| Supabase                                 | Postgres with row level security, sign-in, scheduled jobs and functions |
| Cloudflare Pages                         | Hosting                                                                 |
| Web Push                                 | Phone notifications, with no third-party push service                   |
| Resend, Sentry, Cloudflare Web Analytics | Email, error reports, and traffic statistics                            |
| Vitest, Playwright, pgTAP                | Unit, end-to-end and database tests                                     |

## Getting started

### Requirements

- [Node.js](https://nodejs.org) 24 or later, with npm
- [Git](https://git-scm.com), with access to this private repository
- A Supabase to connect to, one of:
  - **Staging:** membership in the `twelve-staging` project. This is how the team works.
  - **Local:** [Docker Desktop](https://www.docker.com/products/docker-desktop/). No Supabase account needed.

### Steps

**1. Clone the repository**

```bash
git clone https://github.com/TwelveGoals/TWELVE.git
cd TWELVE
git checkout develop
```

Expected: `git branch --show-current` prints `develop`.

**2. Install the packages**

```bash
npm ci
```

Expected: it ends with no `npm error` lines.

**3. Create the environment file**

```bash
cp .env.example .env.local
```

Expected: a new `.env.local` file with empty values. Git ignores it.

**4. Fill in the values**

_Staging:_ copy both values from the Supabase dashboard, `twelve-staging` > Project Settings > API Keys.

_Local:_ start Supabase on your computer with Docker Desktop running. The first run downloads a few GB.

```bash
npx supabase start
npx supabase status -o env
```

Expected: a list of values. Copy `API_URL` into `VITE_SUPABASE_URL`, and `PUBLISHABLE_KEY` into `VITE_SUPABASE_PUBLISHABLE_KEY`.

**5. Check the connection**

```bash
npm run supabase:check
```

Expected: `Connected to` and the host name. With a local Supabase it also says that email confirmation is off. That is fine: you can sign up without a code.

**6. Run the site**

```bash
npm run dev
```

Expected: `Local: http://localhost:5173/`. Open the address and you will see the sign-in screen, where you can create an account.

### Environment variables

| Name                            | Required | Where it comes from                                                              |
| ------------------------------- | -------- | -------------------------------------------------------------------------------- |
| `VITE_SUPABASE_URL`             | Yes      | Supabase dashboard, or `API_URL` of the local Supabase                           |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Yes      | Supabase dashboard, or `PUBLISHABLE_KEY` of the local Supabase                   |
| `VITE_VAPID_PUBLIC_KEY`         | No       | The VAPID public key of staging. Without it, phone notifications are unavailable |
| `VITE_SENTRY_DSN`               | No       | Set only in Cloudflare's Production environment. Leave it out locally            |

Everything that starts with `VITE_` is shipped to the browser. Never put a secret or `service_role` key here.

### Troubleshooting

| Problem                                                   | What to do                                                                                  |
| --------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| The console says `Missing VITE_SUPABASE_URL`              | Fill in `.env.local`                                                                        |
| The console says the publishable key "holds a secret key" | Replace it with the publishable key                                                         |
| The site shows a test clock banner and another date       | Someone moved the staging clock. See [Test clock](docs/supabase.md#test-clock-staging-only) |
| `db:push`, `link` or `migration list` cannot connect      | The network blocks database ports. See [Network](docs/supabase.md#network)                  |
| Playwright has no browser to run                          | Run `npx playwright install chromium` once                                                  |

## Development

### Commands

| Command                  | What it does                                                                 |
| ------------------------ | ---------------------------------------------------------------------------- |
| `npm run dev`            | Dev server with hot reload                                                   |
| `npm run build`          | Type check and build to `dist`                                               |
| `npm run typecheck`      | Type check only                                                              |
| `npm run lint`           | ESLint                                                                       |
| `npm run format`         | Format code with Prettier                                                    |
| `npm run format:check`   | Check formatting without changing files                                      |
| `npm run i18n:check`     | Check that en.json and he.json have the same keys                            |
| `npm test`               | Unit tests (Vitest)                                                          |
| `npm run test:e2e`       | End-to-end tests (Playwright). First time: `npx playwright install chromium` |
| `npm run supabase:check` | Check that .env.local connects to a Supabase project                         |
| `npm run db:types`       | Generate TypeScript types from the database schema (staging)                 |
| `npm run db:push`        | Apply new migrations to the linked project                                   |
| `npm run db:test`        | Database tests (pgTAP) against the local Supabase                            |

### Structure

```
src/
  app/        entry point, routes, providers
  features/   one folder per feature
  domain/     product rules as pure, tested calculations
  shared/     ui, hooks, lib
  locales/    en.json, he.json
  styles/     tokens.css, global.css
supabase/     migrations, functions, email templates, snippets, database tests
e2e/          Playwright tests
scripts/      tooling (e.g. translation key parity check)
docs/         guides and README images
```

### Environments

| Environment | Branch       | URL                                    | Supabase         |
| ----------- | ------------ | -------------------------------------- | ---------------- |
| Production  | `main`       | https://twelvegoals.app                | `twelve-prod`    |
| Staging     | `develop`    | https://develop.twelve-goals.pages.dev | `twelve-staging` |
| PR preview  | other branch | Link shown in the PR                   | `twelve-staging` |

Hosted on Cloudflare Pages (project `twelve-goals`). The `VITE_SUPABASE_*` variables are set there separately for Production and Preview.

### Tests

- **Unit tests** (`npm test`) sit next to the code they check. CI runs them on every pull request, with the type check, lint, formatting, translation check and build.
- **Database tests** (`npm run db:test`) run against a local Supabase. CI runs them when `supabase/` changes.
- **End-to-end tests** (`npm run test:e2e`) run in CI on pull requests into `main`.

### Workflow

`main` = production, `develop` = staging. One branch per task (`feat/`, `fix/`, `chore/`), a pull request into `develop`, green checks and the other partner's approval before merging.

## Documentation

- [DECISIONS.md](DECISIONS.md): background, product rules, architecture and the work plan
- [CLAUDE.md](CLAUDE.md): working rules and scope, in short
- [docs/supabase.md](docs/supabase.md): migrations, database tests, admins and the test clock
- [docs/backup-restore.md](docs/backup-restore.md): nightly backups and how to restore one
