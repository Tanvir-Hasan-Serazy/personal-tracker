# Personal Tracker

A private, single-owner web application for tracking focused activity time, cumulative goals, daily streaks, and calorie/workout check-ins.

The app is intentionally scoped to one owner: the first account is created through a controlled owner-setup flow, public registration is blocked afterward, and every protected page and mutation requires an authenticated session.

## Table of Contents

- [Features](#features)
- [Tech Stack](#tech-stack)
- [Architecture](#architecture)
- [Routes](#routes)
- [Project Structure](#project-structure)
- [Getting Started](#getting-started)
  - [Requirements](#requirements)
  - [Environment Variables](#environment-variables)
  - [Install and Run](#install-and-run)
  - [Prisma 7 Compatibility](#prisma-7-compatibility)
  - [Database and Migrations](#database-and-migrations)
  - [Seed Data](#seed-data)
- [Available Scripts](#available-scripts)
- [Behavior Reference](#behavior-reference)
  - [Activities and Targets](#activities-and-targets)
  - [Time Tracking and Daily Attribution](#time-tracking-and-daily-attribution)
  - [Activity Streaks](#activity-streaks)
  - [Daily Check-Ins](#daily-check-ins)
- [Data Model](#data-model)
- [Authentication and Security](#authentication-and-security)
- [Testing and Verification](#testing-and-verification)
- [Deployment](#deployment)
- [Database Backup](#database-backup)
- [Troubleshooting](#troubleshooting)
- [Known Limitations and Out of Scope](#known-limitations-and-out-of-scope)
- [Related Documentation](#related-documentation)

## Features

- **Single-owner authentication**
  - Self-hosted Better Auth with email/password sign-in.
  - Atomic first-owner setup using an application-owned claim row.
  - Public signup blocked after the owner exists, including direct API requests.
  - Persistent HTTP-only sessions, sign-out, and email-based password reset via Gmail SMTP.
- **Activity tracking**
  - Create, edit, and delete named activities.
  - Explicit starting total on creation (for example `0`, `9.5`, or `9:30`).
  - Optional target duration and visual progress with remaining time and completed state.
  - Case-insensitive duplicate-name rejection in application logic plus an exact-name unique constraint in the database.
- **Persistent timer**
  - Only one activity can run at a time, enforced through serialized transactions and a database partial unique index.
  - Timer state is stored in Postgres, so a running timer survives reloads, navigation, and serverless cold starts.
  - Starting another activity automatically stops the running activity and commits its elapsed whole seconds first.
  - Starting an already-running activity is a no-op.
  - Stopping an inactive timer changes nothing.
  - Editing an activity never resets its running timer; deleting a running activity discards its uncommitted elapsed time.
- **Daily attribution and streaks**
  - Committed timer intervals are split at local midnights in `APP_TIMEZONE`, including DST transitions.
  - Per-activity, per-local-date aggregate rows (`ActivityDay`) power current and longest streaks.
  - Per-activity monthly calendar with previous/next navigation, completed-day markers, today outline, future-date muting, and accessible date labels.
  - Month data is loaded on demand and cached client-side.
- **Daily check-ins**
  - One entry per calendar date (upsert by unique date).
  - Whole-number calories from `0` to `100,000`.
  - Multi-select workout body parts: `Legs`, `Back`, `Chest`, `Shoulders`, `Arms`, `Core`, `Glutes`, `Cardio`, `Full Body`.
  - Load/edit any past date up to today; future dates are rejected.
  - Recent seven-day history, newest first, with unlogged days clearly marked.
- **Focus clock**
  - Dedicated `/clock` page with live application-timezone digital time, an analog clock, quick activity switching/start/stop, and progress indicators.
- **Responsive, accessible UI**
  - Dark themed interface built with Tailwind CSS 4, shadcn/Base UI primitives, Lucide icons, and Sonner toasts.
  - Accessible labels, keyboard-operable controls, focus handling in dialogs, reduced-motion support, and server-anchored timer ticking.

## Tech Stack

| Layer | Technology |
| --- | --- |
| Framework | Next.js 16.5 (App Router, Server Components, Server Actions, Cache Components, partial prefetching, React Compiler) |
| UI runtime | React 19.3, TypeScript 5.9 |
| Styling | Tailwind CSS 4.3, shadcn/ui (`base-nova` style), Base UI React, `class-variance-authority`, `cn`, `framer-motion`, `tw-animate-css` |
| Icons and feedback | `lucide-react`, `sonner` |
| Dates and calendars | `date-fns`, `react-day-picker`, `Intl.DateTimeFormat` with IANA timezones |
| Validation | Zod 4 (`src/lib/schema/`) |
| Database | Neon Postgres |
| ORM | Prisma 7.10.1 (`prisma`, `@prisma/client`, `@prisma/adapter-neon`) with generated client at `src/generated/prisma` |
| Authentication | Self-hosted Better Auth 1.7.29 with Prisma adapter and `nextCookies` plugin |
| Email | Nodemailer over Gmail SMTP (port 465, TLS) for password-reset messages |
| Testing | Vitest 4.1 (Node environment; component tests render static markup with React DOM Server and mocked server dependencies) |
| Linting | ESLint 10 with `eslint-config-next` |
| Deployment target | Vercel + Neon (see [deployment guide](docs/deployment-vercel-neon.md)) |

## Architecture

### Rendering and data flow

- The app uses the Next.js 16 App Router with `cacheComponents`, `partialPrefetching`, and `reactCompiler` enabled in `next.config.ts`.
- Protected pages (`/` and `/clock`) call `requireSession()` and wrap request-time data reads in `<Suspense>` boundaries after `await connection()`.
- Server Components load a serializable snapshot through Prisma and pass it to client components. All date-sensitive values (`todayKey`, `currentMonthKey`, `selectedDateKey`, `serverNow`, and `timeZone`) are derived on the server from `APP_TIMEZONE`, avoiding browser-timezone hydration mismatches.
- Client timer displays anchor their local clock to the server-provided render timestamp and tick locally; elapsed time is always recomputed from the persisted `timerStartedAt` timestamp.
- Mutations are Server Actions in `src/app/actions/` and `src/app/auth/*/action.ts`. Every protected action calls `requireSession()` before validating input with Zod, mutating the database, and revalidating affected routes.
- Actions return a discriminated `ActionResult` (`{ success: true }` or `{ error, fieldErrors? }`) and never expose raw database errors to the client.

### Timer transaction design

- Timer operations run inside Prisma `Serializable` transactions using database time (`CURRENT_TIMESTAMP`) as the authoritative clock.
- Conditional `updateMany` writes check the expected `timerStartedAt` value to catch concurrent timer changes.
- Transactions retry up to five times on serialization conflicts (`P2034`) or detected timer write conflicts.
- Starting another activity stops the running activity, increments its `totalSeconds`, clears `timerStartedAt`, and upserts its `ActivityDay` segments in the same transaction before starting the new timer.
- The partial unique index `Activity_one_running_timer_key` enforces at most one activity with a non-null `timerStartedAt`, while serializable transactions and conditional writes keep totals and daily aggregates consistent.

### Validation and integrity

- Zod schemas in `src/lib/schema/` validate auth input, activity names/durations/targets, daily-log dates/calories/body parts, and action payloads on the server.
- Database constraints provide defense in depth: non-negative activity totals, positive targets, positive daily tracked seconds, bounded calories, unique exact activity names, unique daily-log dates, and the single-running-timer partial index.
- `ActivityDay` is streak history, not a ledger that reconciles with `Activity.totalSeconds` (see [Known Limitations](#known-limitations-and-out-of-scope)).

## Routes

| Route | Access | Purpose |
| --- | --- | --- |
| `/` | Authenticated owner | Main ledger dashboard: interactive timer, activity list and management, per-activity streak summaries and calendars, daily check-in form, seven-day recent history, and tracked total overview. Accepts `?date=YYYY-MM-DD` to select a past check-in date; invalid or future dates fall back to today with an error message. |
| `/clock` | Authenticated owner | Focus view with live local time, analog clock, selected-activity timer, start/stop controls, and progress display. |
| `/auth/sign-in` | Public (redirects signed-in owner to `/`) | Email/password sign-in; links to owner setup only while no owner claim exists. |
| `/auth/sign-up` | Public until owner is claimed, otherwise redirects to `/auth/sign-in` | One-time initial owner account setup. |
| `/auth/forgot-password` | Public | Request a password-reset email. Always shows a non-enumerating confirmation after submission. |
| `/auth/reset-password` | Public | Set a new password using the reset token from the email link. |
| `/api/auth/[...path]` | Public Better Auth handler | Handles Better Auth GET/POST endpoints. Direct `POST` requests ending in `/sign-up/email` are blocked with HTTP 403 (`OWNER_SETUP_ONLY`); registration must use the owner-setup Server Action. |

## Project Structure

```text
.
├── src/
│   ├── app/
│   │   ├── actions/
│   │   │   ├── tracking.ts          # Activity CRUD, timer actions, calendar-month action
│   │   │   └── daily-log.ts         # Daily check-in save action
│   │   ├── api/auth/[...path]/
│   │   │   └── route.ts             # Better Auth Next.js handler + signup block
│   │   ├── auth/
│   │   │   ├── forgot-password/     # Reset-link request page
│   │   │   ├── reset-password/      # Token-based new-password page and form
│   │   │   ├── sign-in/             # Sign-in page and Server Action
│   │   │   ├── sign-out/            # Sign-out Server Action
│   │   │   └── sign-up/             # Initial owner-setup page and Server Action
│   │   ├── clock/page.tsx           # Protected focus clock page
│   │   ├── error.tsx                # Route error boundary with retry
│   │   ├── globals.css              # Tailwind 4 theme tokens and dark palette
│   │   ├── layout.tsx               # Root layout, header/footer, toaster, metadata (noindex)
│   │   └── page.tsx                 # Protected dashboard entry point
│   ├── components/
│   │   ├── auth/                    # Sign-in/sign-up/logout client forms
│   │   ├── landing/TimerClock.tsx   # Shared timer card UI
│   │   ├── layout/                  # Header, session header, footer
│   │   ├── tracker/                 # Dashboard, activity card/calendar/progress, check-ins, clock
│   │   └── ui/                      # shadcn/Base UI primitives and analog clock
│   ├── generated/prisma/            # Committed generated Prisma client
│   └── lib/
│       ├── auth/
│       │   ├── server.ts            # Better Auth server config
│       │   ├── client.ts            # Better Auth React client
│       │   ├── session.ts           # getSession / requireSession helpers
│       │   ├── claim-owner.ts       # Atomic owner setup claim/release
│       │   └── email.ts             # Gmail SMTP password-reset delivery
│       ├── schema/                  # Zod schemas and ActionResult helpers
│       ├── tracking/
│       │   ├── activities.ts        # Activity CRUD and month-day queries
│       │   ├── timers.ts            # Transactional start/stop/switch logic
│       │   ├── daily-logs.ts        # DailyLog get/list/upsert mapping
│       │   ├── dashboard.ts         # Dashboard snapshot builder
│       │   ├── streaks.ts           # Current/longest streak calculation
│       │   ├── dates.ts             # APP_TIMEZONE date keys and midnight interval splitting
│       │   ├── duration.ts          # Duration parsing/formatting and target math
│       │   ├── calendar.ts          # Monday-first six-week month grid
│       │   └── types.ts             # Shared tracker types and activity colors
│       ├── prisma.ts                # PrismaNeon adapter client singleton
│       └── utils.ts                 # `cn` class helper
├── prisma/
│   ├── migrations/                  # Versioned SQL migrations (4 migrations)
│   ├── schema.prisma                # Tracker + self-hosted Better Auth models
│   └── seed.ts                      # Optional demo activity seed script
├── docs/
│   └── deployment-vercel-neon.md    # Production deployment runbook
├── scripts/
│   └── backup-database.ps1          # PowerShell pg_dump backup helper
├── test/                            # Unit, component, action, acceptance, and integration tests
├── openspec/                        # Capability specs, proposals, designs, and archived changes
├── proxy.ts                         # Optimistic cookie-presence redirect (not an auth boundary)
├── prisma.config.ts                 # Prisma CLI config using DATABASE_URL_UNPOOLED
├── next.config.ts                   # Next.js 16 configuration
├── vitest.config.mts                # Vitest config with `@` alias to src
├── package.json                     # Scripts and dependencies
└── .env                             # Local secrets (untracked; never commit)
```

## Getting Started

### Requirements

- Node.js 20.9 or newer and npm
- A Neon Postgres database reachable from the local app
- A Google account with 2-Step Verification and an App Password if password-reset emails are needed
- PostgreSQL command-line tools (`pg_dump`) on `PATH` only if you use the backup script

### Environment Variables

Create an untracked `.env` file in the repository root. Keep `.env` out of version control; the repository ignores `.env*` files.

| Variable | Required | Purpose | Local example / rule |
| --- | --- | --- | --- |
| `DATABASE_URL` | Yes (runtime) | Pooled Neon Postgres URL used by the runtime Prisma adapter (`PrismaNeon`). | Choose the pooled URL; its host contains `-pooler`. |
| `DATABASE_URL_UNPOOLED` | Yes (Prisma CLI/migrations) | Direct Postgres URL used by `prisma.config.ts` for migrations, introspection, and other CLI operations. Also preferred by the backup script. | Choose the direct URL; do not use a pooler here (host must not contain `-pooler`). |
| `BETTER_AUTH_URL` | Yes | Canonical origin for Better Auth and trusted-origin checks. | `http://localhost:3000` locally; exact HTTPS origin in production, including scheme and host, with no route path. |
| `BETTER_AUTH_SECRET` | Yes | Better Auth signing/encryption secret. | Generate a unique random value of at least 32 characters; the server refuses to start with a missing or shorter secret. Use a different secret per environment and never commit it. |
| `APP_TIMEZONE` | No (defaults to `UTC`) | IANA timezone for local calendar dates, timer attribution, check-ins, and streak calculations. | Use an IANA name such as `America/New_York`; invalid names fail explicitly when the app reads the setting. Changing it is not retroactive. |
| `GMAIL_USER` | Required only for password-reset email | Gmail account used as the SMTP sender. | `your-address@gmail.com`. Ordinary sign-in works without it; password reset fails if it is missing. |
| `GMAIL_APP_PASSWORD` | Required only for password-reset email | Google App Password for SMTP authentication, not the normal Google account password. | Requires 2-Step Verification on the Google account; whitespace is stripped from the value. |
| `AUTH_EMAIL_FROM` | Optional; defaults to `GMAIL_USER` | Sender name/address for reset messages. | Must resolve to the same email address as `GMAIL_USER` (for example `Personal Tracker <your-address@gmail.com>`). |

Notes:

- The project uses **self-hosted Better Auth** with Neon Postgres. Authentication tables are application-owned and managed by Prisma migrations.
- Initial owner setup runs through the server action and an atomic owner-claim row; later public signup is blocked.
- There is no Neon Managed Auth webhook or `@neon/auth` integration, and local setup does not need a public tunnel.
- The app needs outbound access to Neon; password-reset mail also needs outbound SMTP access to `smtp.gmail.com:465`.
- Do not prefix secrets with `NEXT_PUBLIC_`.

For production, set `BETTER_AUTH_URL` to the exact public app origin and use a separate strong `BETTER_AUTH_SECRET`. Better Auth uses secure, HTTP-only cookies for HTTPS deployments. See the [Vercel + Neon deployment guide](docs/deployment-vercel-neon.md) before deploying.

### Install and Run

```bash
npm install
npm run db:generate
npm run db:migrate
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

- If no owner exists, `/auth/sign-up` (or the sign-in page link) lets you create the owner account.
- After the owner claim exists, `/auth/sign-up` redirects to sign-in and public signup requests are rejected.
- Sign-in and sign-out are available from the auth pages and header.
- Password reset requires the Gmail variables above.

### Prisma 7 Compatibility

Keep `prisma`, `@prisma/client`, and `@prisma/adapter-neon` on the same **7.x major**. This lockfile currently resolves all three to **7.10.1**. Do not independently upgrade one package to Prisma 8; upgrade the CLI, client, and Neon adapter together after checking compatibility.

### Database and Migrations

The Prisma schema and migrations include both tracker tables and Better Auth tables. Prisma CLI reads `DATABASE_URL_UNPOOLED` through `prisma.config.ts`; the runtime adapter in `src/lib/prisma.ts` reads `DATABASE_URL`. Keep these roles separate:

- **Runtime** uses the pooled Neon URL (`-pooler` host) for serverless-friendly connections.
- **Migrations and CLI** use the direct Neon URL (no `-pooler`) for reliable DDL operations.

Before applying migrations to an existing database, inspect its migration history and actual tables:

```bash
npx prisma migrate status
```

Apply committed migrations to the intended database/branch only:

```bash
npm run db:migrate:deploy
```

The repository may contain older tracker migrations that have not been recorded as applied in a particular database. If `migrate status` reports pending migrations or a mismatch, inspect the target branch's actual tables and migration history before applying anything. Never resolve drift by resetting a database that contains tracker data.

Generate the Prisma client after schema changes:

```bash
npm run db:generate
```

For a fresh local database, use `npm run db:migrate` to create and apply a development migration. For an existing or deployment database, use the reviewed migrations with `npm run db:migrate:deploy`; do not reset a database containing tracker data to work around drift.

Migration history in this repository:

| Migration | Purpose |
| --- | --- |
| `20261204153739_add_goal_models` | Creates initial tracker enums and tables: `Activity`, `ActivityDay`, `DailyLog`, `OwnerSetupClaim`, plus indexes and the cascading `ActivityDay -> Activity` foreign key. |
| `20261207183000_add_better_auth` | Creates self-hosted Better Auth tables: `User`, `Session`, `Account`, `Verification`, with indexes and cascading foreign keys. |
| `20261214205500_add_glutes_body_part` | Adds `GLUTES` to the Postgres `BodyPart` enum. |
| `20261224120000_add_data_integrity_constraints` | Adds CHECK constraints for non-negative totals, positive targets/daily seconds, bounded calories, and the partial unique index allowing at most one running timer. |

### Seed Data

An optional seed script inserts three demo activities (deep work/writing, reading, strength training) with fixed names and totals/targets. Existing rows are preserved via upsert:

```bash
npm run db:seed
```

`prisma/seed.ts` loads `DATABASE_URL` (use a local/development branch) and requires the generated Prisma client (`npm run db:generate`).

## Available Scripts

| Script | Command | Description |
| --- | --- | --- |
| `npm run dev` | `next dev` | Start the Next.js development server. |
| `npm run build` | `next build` | Create a production build. |
| `npm run start` | `next start` | Serve the production build. |
| `npm run lint` | `eslint` | Run ESLint across the project. |
| `npm run typecheck` | `tsc --noEmit` | Type-check without emitting files. |
| `npm test` | `vitest run` | Run the Vitest test suite once. |
| `npm run db:generate` | `prisma generate` | Regenerate the Prisma client in `src/generated/prisma`. |
| `npm run db:migrate` | `prisma migrate dev` | Create/apply development migrations (fresh local databases). |
| `npm run db:migrate:deploy` | `prisma migrate deploy` | Apply committed migrations (existing/deployment databases). |
| `npm run db:seed` | `tsx prisma/seed.ts` | Insert optional demo activities. |

## Behavior Reference

### Activities and Targets

- Activity names are trimmed and required. The database enforces exact-name uniqueness; application logic also rejects names that match an existing activity while ignoring case.
- Creating an activity requires an explicitly entered starting total; a missing value is a validation error rather than an implicit zero.
- Accepted duration inputs are:
  - Decimal hours with at most two decimal places, such as `9.5` (rounded to the nearest whole second).
  - Hours and minutes as `h:mm` with minutes `0`–`59`, such as `9:30`.
  - Seconds-bearing values such as `9:30:15`, negative values, and malformed input are rejected.
- The optional target uses the same duration formats and must be greater than zero.
- Cumulative totals are stored in whole seconds. Display formatting shows hours and minutes (for example `402h 15m` or `9h`); running timers show hours, minutes, and seconds.
- An activity's total may exceed its target. Progress is capped at 100% and shows a completed state once total time reaches or exceeds the target; activities without a target show only their logged total and no progress bar.
- Editing an activity updates its name, current total, and target without resetting a running timer. Deleting an activity permanently removes its cumulative total and daily history; deleting a running activity discards its uncommitted elapsed time and does not start another timer.

### Time Tracking and Daily Attribution

- **Application timezone (`APP_TIMEZONE`)**: Calendar dates for timer attribution and daily tracking use `APP_TIMEZONE` (defaulting to `UTC` if omitted). Changing `APP_TIMEZONE` affects future timer commits and date boundaries without retroactively rewriting existing `ActivityDay` rows.
- **When daily rows are recorded**: `ActivityDay` rows are written only when a running timer is stopped or switched to another activity, inside the same serializable database transaction that adds elapsed whole seconds to `Activity.totalSeconds` and clears `timerStartedAt`.
- **No mark while running**: Starting a timer, calling start on the already-running activity (a no-op), or stopping an inactive timer writes no `ActivityDay` rows. A running timer does not mark today complete until it is stopped or switched.
- **Midnight and DST splitting**: Committed intervals (`timerStartedAt` to database `CURRENT_TIMESTAMP`) are partitioned at `APP_TIMEZONE` local midnights, handling multi-day runs, month/year boundaries, and 23-hour spring-forward / 25-hour fall-back DST days. Segment seconds always sum to the exact whole seconds added to `Activity.totalSeconds`; durations under one whole second produce no `ActivityDay` row.
- **Multiple sessions and deletion**: Multiple sessions committed on the same local date increment the same `(activityId, day)` row. Deleting an activity cascades and removes its `ActivityDay` history.
- **No-backfill limitation**: `ActivityDay` tracks daily streak history, not an accounting ledger for `Activity.totalSeconds`. Creating an activity with an existing starting total (such as `9.5` or `9:30`), correcting `totalSeconds`, or renaming an activity never creates, modifies, or backfills `ActivityDay` rows.

### Activity Streaks

- **Complete date**: A local calendar date is complete for an activity when at least one whole second has been committed to its `ActivityDay` row by stopping or switching its timer.
- **Current streak**: The number of consecutive complete dates ending today when today is complete, or yesterday when today is not yet complete. This one-day grace period keeps yesterday's streak alive while today's timer has not been committed yet. If neither today nor yesterday is complete, the current streak is 0.
- **Longest streak**: The largest consecutive run of complete dates in the activity's history up to today. Gaps split runs; tied runs have the same longest value. Future dates are ignored.

For example, if today is 14 December and 12–13 December are complete but today is not, the current streak is 2. If 14 December is then committed, it becomes 3. If only 12 and 14 December are complete, the gap makes the current streak 1 (assuming today is the 14th). Streaks are calculated independently for each activity using `APP_TIMEZONE`; calendar date keys are compared as dates, so month/year boundaries do not break consecutive runs. Starting totals and manual total corrections do not count as complete dates.

The per-activity calendar shows a Monday-first, fixed six-week grid. Completed dates are visually marked and labelled with their tracked duration; today is outlined even when incomplete; future dates are muted; navigation stops at the current month.

### Daily Check-Ins

- One `DailyLog` row per calendar date, selected via `/?date=YYYY-MM-DD` (defaults to today in `APP_TIMEZONE`). Saving an existing date updates that row in place.
- Dates after today in `APP_TIMEZONE` are rejected by both the UI date picker and server validation. Invalid/future `date` query parameters fall back to today and show an error.
- Calories accept a whole number from `0` to `100,000` using either plain digits or comma-grouped input (for example `2,150`); negative, fractional, or larger values are rejected.
- Body parts are selected from the fixed nine-option list and deduplicated before persistence. Zero selected body parts is valid and stores an empty selection.
- The dashboard shows the current selected date's form and the seven most recent calendar dates (today and the previous six days), newest first. Days without an entry display as `Unlogged`.

## Data Model

Prisma models are defined in `prisma/schema.prisma`; the generated client is committed under `src/generated/prisma`.

| Model | Purpose | Key fields and constraints |
| --- | --- | --- |
| `Activity` | Named activity with cumulative tracked time and optional target. | `id` UUID PK, `name` unique, `totalSeconds` integer (`>= 0` check), `targetSeconds` nullable (`> 0` check), `timerStartedAt` nullable timestamp, timestamps. Partial unique index on `timerStartedAt IS NOT NULL` allows at most one running activity. |
| `ActivityDay` | Per-activity daily streak history aggregate. | Composite PK `(activityId, day)` where `day` is a `DATE`, `trackedSeconds` integer (`> 0` check), timestamps. FK to `Activity` with `ON DELETE CASCADE`. |
| `DailyLog` | One calorie/workout check-in per calendar date. | `id` UUID PK, `logDate` unique `DATE`, `calories` integer (`0..100000` check), `bodyParts` `BodyPart[]` array, timestamps. |
| `OwnerSetupClaim` | Singleton guard atomically reserving initial owner setup. | `id` enum PK defaulting to `OWNER`, `createdAt`. Duplicate insert (`P2002`) means the owner slot is already claimed. |
| `User` | Better Auth user record. | `id` PK, `name`, unique `email`, `emailVerified`, optional `image`, timestamps. |
| `Session` | Better Auth session records. | `id` PK, unique `token`, `expiresAt`, optional IP/user-agent, `userId` FK to `User` with cascade, `userId` index. |
| `Account` | Better Auth account/credential records. | `id` PK, unique `(providerId, accountId)`, `userId` FK cascade, optional tokens/timestamps/scope/password, `userId` index. |
| `Verification` | Better Auth verification/reset records. | `id` PK, `identifier` (indexed), `value`, `expiresAt`, timestamps. |

Enum notes:

- `BodyPart` in Postgres contains `BACK`, `BICEPS`, `CHEST`, `TRICEPS`, `LEGS`, `SHOULDERS`, `ARMS`, `CORE`, `GLUTES`, `CARDIO`, `UPPER`, `LOWER`, `FULL_BODY`. The current UI/validation accepts the nine labels `Legs`, `Back`, `Chest`, `Shoulders`, `Arms`, `Core`, `Glutes`, `Cardio`, and `Full Body`.
- `OwnerClaimKey` contains the singleton value `OWNER`.

All date-only values (`ActivityDay.day`, `DailyLog.logDate`) are stored as Postgres `DATE` columns and computed from `APP_TIMEZONE` local calendar dates, not browser timezones.

## Authentication and Security

- **Self-hosted Better Auth** is configured in `src/lib/auth/server.ts` with `appName: "Personal Tracker"`, `baseURL: BETTER_AUTH_URL`, `secret: BETTER_AUTH_SECRET`, and `trustedOrigins: [BETTER_AUTH_URL]`. Both `BETTER_AUTH_URL` and `BETTER_AUTH_SECRET` are mandatory at startup, and the secret must be at least 32 characters.
- **Initial owner setup** works as follows:
  1. `/auth/sign-up` checks for the `OwnerSetupClaim` row; if present it redirects to sign-in.
  2. The `signUpWithEmail` Server Action validates name/email/password with Zod, attempts to atomically insert the `OWNER` claim row, and only then calls `auth.api.signUpEmail`.
  3. If user creation fails, the action releases the claim only when the `User` table has zero rows; if recovery cannot be verified, it fails closed to avoid ever creating a second owner.
- **Registration lockout**: The Better Auth API route rejects `POST` requests whose path ends with `/sign-up/email` with HTTP 403 and `OWNER_SETUP_ONLY`. After setup, the sign-up page also redirects to sign-in.
- **Session enforcement**: Protected pages call `requireSession()` (redirecting unauthenticated visitors to `/auth/sign-in`), and every protected Server Action calls `requireSession()` before any read/write. `proxy.ts` is only an optimistic cookie-presence redirect and is explicitly not an authorization boundary.
- **Auth errors**: Sign-in and sign-up actions return generic errors without revealing whether an email exists. Password-reset requests always show the same non-enumerating response.
- **Password rules**: Sign-up and reset require at least 8 characters (maximum 128); sign-up names are trimmed and limited to 1–100 characters; emails are validated and limited to 254 characters.
- **Password reset email**: Nodemailer connects to `smtp.gmail.com:465` with TLS using `GMAIL_USER` and `GMAIL_APP_PASSWORD`. `AUTH_EMAIL_FROM` defaults to `GMAIL_USER`, and its parsed address must match `GMAIL_USER`; reset email HTML escapes the user name and URL. Reset links expire after one hour (as stated in the UI).
- **Cookies and origins**: Better Auth issues HTTP-only cookies and uses secure cookies for HTTPS deployments. Keep `BETTER_AUTH_URL` exactly equal to the deployment origin; do not use wildcards or arbitrary origins.
- **Privacy**: Root metadata disables search indexing and following (`robots: { index: false, follow: false }`). Database credentials and auth secrets never reach the client.

## Testing and Verification

Run the application checks with:

```bash
npm run lint
npm run typecheck
npm test
npx prisma validate
npx prisma generate
npm run build
```

The Vitest suite (`test/`) covers:

- **Pure tracking logic**: duration parsing/formatting and target progress, timezone date keys, local-midnight/DST interval splitting, month grid generation, streak calculation, dashboard snapshot assembly.
- **Schema validation**: activity input formats and daily-log calories/dates/body parts.
- **Data-access and action behavior**: activity CRUD, timer transactions, daily-log upserts, dashboard loading, tracking/daily-log Server Actions with session checks, auth API route signup blocking, owner-claim concurrency/recovery, password-reset email behavior, and session helpers.
- **Acceptance scenarios**: end-to-end mocked flows for daily logs and timer/daily attribution (including reload persistence, editing, deletion, cross-midnight splitting, and same-day aggregation).
- **Component tests**: tracker UI, activity calendar, and analog clock.

### Opt-In Neon Concurrency Integration Test

The Neon concurrency integration test in `test/integration/neon-timer-concurrency.test.ts` is skipped by default. Run it only against a disposable Neon branch that has no running activities, never against production or any database with real data. Both variables must be set, and the confirmation must match exactly:

```powershell
$env:NEON_TEST_DATABASE_URL = "postgresql://USER:PASSWORD@DIRECT-NEON-HOST/DB?sslmode=require"
$env:NEON_TEST_CONFIRM_DISPOSABLE_BRANCH = "I confirm this is a disposable Neon branch"
npm test
```

The test creates temporary activities, starts timers concurrently, verifies that at most one activity is left running with no rejected starts, and removes its fixtures afterward.

## Deployment

The full production runbook is in [docs/deployment-vercel-neon.md](docs/deployment-vercel-neon.md). Key points:

- Deploy as a single Next.js application on Vercel with a Neon Postgres project.
- Keep Preview and Production environment variables separate, and point Preview/branch deployments at a disposable Neon branch never shared with Production.
- Use the pooled Neon URL for `DATABASE_URL` (runtime) and the direct URL for `DATABASE_URL_UNPOOLED` (migrations).
- Set `BETTER_AUTH_URL` to the exact production origin and use a unique `BETTER_AUTH_SECRET` (at least 32 characters) per environment.
- Set `APP_TIMEZONE` explicitly for production and Preview.
- Run committed migrations as an explicit pre-deployment step (`npm run db:migrate:deploy`, or via `vercel env run -e production -- npm run db:migrate:deploy`). Do not run `prisma migrate dev` against production and do not run migration generation inside `next build`.
- Establish the single owner once through the setup page on the deployment; do not enable or migrate Neon Managed Auth tables.
- Smoke-test on Preview: anonymous redirect, one-time owner setup, sign-in/out, activity creation with explicit starting totals, timer start/switch/stop and reload persistence, daily check-in save/edit and recent history, calendar navigation, logs, and migration status.
- Review current Neon Free and Vercel Hobby limits in the deployment guide before relying on quotas; they can change.

## Database Backup

`scripts/backup-database.ps1` creates a custom-format PostgreSQL dump using `pg_dump`:

```powershell
pwsh -File .\scripts\backup-database.ps1
# Optional custom destination directory
pwsh -File .\scripts\backup-database.ps1 -BackupDirectory D:\Backups
```

Behavior:

- Requires `pg_dump` from the PostgreSQL command-line tools to be installed and on `PATH`.
- Resolves the connection string by checking, in order: `DATABASE_URL_UNPOOLED` from the process environment, `DATABASE_URL_UNPOOLED` from the project `.env` file, `DATABASE_URL` from the process environment, then `DATABASE_URL` from `.env`. It prefers the direct URL and rejects pooled `-pooler` hosts.
- Writes `personal-tracker-<yyyyMMdd-HHmmss>.dump` to `Documents\personal-tracker-backups` by default.
- Runs `pg_dump --format=custom --no-owner --no-acl`.
- Restore using PostgreSQL `pg_restore` against the intended direct branch; verify the target before restoring.

## Troubleshooting

| Symptom | Likely cause | Fix |
| --- | --- | --- |
| Prisma cannot connect during migration | `DATABASE_URL_UNPOOLED` missing or pointing at a pooled host | Set it to the direct Neon URL for the intended branch. |
| Runtime database errors or connection pressure | `DATABASE_URL` is direct or points at an unavailable compute | Use the pooled (`-pooler`) Neon URL and check the Neon project/compute status. |
| Sign-in or origin errors | `BETTER_AUTH_URL` does not exactly match the deployment origin | Set it to the exact scheme + host origin, no route path or trailing slash, and redeploy. |
| Server refuses to start with a Better Auth error | `BETTER_AUTH_URL`/`BETTER_AUTH_SECRET` missing or secret under 32 characters | Set both values; generate a long random secret for each environment. |
| Password reset fails | Gmail variables missing, wrong app password, sender mismatch, or SMTP blocked | Verify `GMAIL_USER`, `GMAIL_APP_PASSWORD` (Google App Password, not account password), `AUTH_EMAIL_FROM` matching `GMAIL_USER`, and outbound SMTP access. Ordinary sign-in is unaffected. |
| Migration drift or pending migration mismatch | Database has an older history or unrecorded tracker migrations | Inspect `npx prisma migrate status`, the branch's migration history, and existing tables before applying anything. Never reset a database containing tracker data. |
| Generated Prisma client missing or stale | Schema changed or `src/generated/prisma` not generated | Run `npm run db:generate`. |
| Invalid timezone error | `APP_TIMEZONE` is not a valid IANA timezone | Use an IANA name such as `America/New_York` or remove it to default to `UTC`. |
| Streak history does not include an activity's starting total | Expected behavior | Only committed timer time creates `ActivityDay` rows; starting totals and total corrections are not backfilled. |
| Backup script says `pg_dump` not found or rejects pooled URL | PostgreSQL client tools missing or pooler URL selected | Install PostgreSQL CLI tools and set `DATABASE_URL_UNPOOLED` to the direct Neon URL. |

## Known Limitations and Out of Scope

- **Single owner only**: no multi-user accounts, sharing, roles, teams, or public profiles.
- **No session history ledger**: the app stores cumulative `totalSeconds` and daily aggregates, not individual timer session records. Cumulative totals can be corrected manually.
- **`ActivityDay` is not an accounting ledger**: its sum does not necessarily equal `Activity.totalSeconds` because starting totals, manual corrections, and renames do not affect daily rows.
- **No streak backfill/editing**: completed dates cannot be manually created, edited, or unmarked; only stopping/switching a timer commits daily time.
- **Long-running timer attribution**: if a timer runs across multiple local midnights, stopping it attributes the elapsed time to every local date it spans, which can create completed dates in hindsight.
- **Timezone changes are not retroactive**: changing `APP_TIMEZONE` changes future attribution and date boundaries but does not rewrite existing `ActivityDay` or `DailyLog` rows.
- **No combined all-activities calendar or year heatmap**; calendars are per activity and month-based.
- **No offline/PWA mode, native mobile app, reminders, notifications, social login, email verification, or public registration.**
- **No meal-level nutrition/macros or workout sets/reps/weights**; daily check-ins capture total calories and body-part selections only.
- **No database reset for drift**: never reset a branch containing real tracker data; reconcile migration history carefully.

## Related Documentation

- [Deploy Personal Tracker with Vercel and Neon](docs/deployment-vercel-neon.md) — production environment setup, migration rollout, owner establishment, smoke tests, and troubleshooting.
- [OpenSpec single-user-auth spec](openspec/specs/single-user-auth/spec.md) — authentication and privacy behavior contracts.
- [OpenSpec personal-tracking change](openspec/changes/add-personal-tracking/proposal.md) — original feature proposal, design decisions, and capability specs for time tracking, streaks, and daily logs.
- [AGENTS.md](AGENTS.md) — repository notes and Next.js 16 workflow guidance for contributors and coding agents.
