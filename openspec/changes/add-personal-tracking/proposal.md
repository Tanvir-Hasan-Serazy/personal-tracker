# Proposal

## Why

Tracking focused work, calories, and workouts is currently scattered across notes and separate apps, which makes progress hard to see and easy to abandon. This change turns the empty Next.js project into one personal dashboard where cumulative work hours build up automatically, each day's calories and trained body parts can be logged in seconds, and per-activity calendars show consistent daily streaks.

## What Changes

- Add a single-owner, email-and-password authenticated web app deployed as one Next.js application on Vercel with Neon Postgres.
- Use Neon Managed Better Auth for authentication and Prisma ORM 7 for tracker data access and migrations. Neon manages its authentication data separately from the application's Prisma schema.
- Provide a controlled first-owner account setup and disable public sign-up after the owner account is established.
- Add time tracking: create named activities (for example "Learn programming"), start and stop a running timer, and automatically add each completed session to that activity's cumulative total.
- Let an activity start from an explicitly entered existing total (0 for a fresh activity, or a value such as 9:30 or 9.5 hours) and optionally define a target in hours with visible progress.
- Make timers survive page reloads and serverless requests by storing the start time in Postgres; only one activity can run at a time.
- Record committed timer time against each activity's local calendar dates, and show a month calendar with current and longest streaks like GitHub's contribution streaks.
- Add a daily log with one entry per calendar date containing calories consumed and the workout body parts trained (for example Legs, Back).
- Show today's log, recent days, and an at-a-glance dashboard for timers, goals, and streaks.
- Document local setup, Prisma migrations, Neon Free plan setup, and Vercel deployment.
- Out of scope for this change: multi-user accounts, sharing, native mobile apps, offline mode, meal-level nutrition or macros, workout sets/reps/weights, timer session history breakdowns, manual streak backfilling or day editing, a combined all-activities calendar, a year heatmap, reminders, and notifications.

## Capabilities

### New Capabilities

- `time-tracking`: named activities, a persistent start/stop timer, cumulative tracked time with an explicitly entered starting balance, optional hour targets, and progress display.
- `activity-streaks`: one daily record per activity and local date, current and longest streak calculation, and a per-activity month calendar.
- `daily-log`: one calorie and workout-body-part entry per calendar date, with edit/upsert behavior and recent history.
- `single-user-auth`: single-owner email/password sign-in, protected pages and mutations, persistent session, controlled owner setup, and logout.

### Modified Capabilities

- None. The project has no existing specs.

## Impact

- Prisma schema and migrations for activities, per-activity daily records, daily logs, and an application-owned owner-claim guard; Neon Managed Better Auth owns authentication data in its `neon_auth` schema. Runtime and migration database URLs are configured through environment variables.
- Timer stop and switch transactions also split elapsed time at local midnights and upsert daily activity records atomically; starting totals and total corrections do not create daily records.
- Runtime dependencies: `@neon/auth`, `@prisma/client@7`, `@prisma/adapter-neon@7`, `zod`, and `server-only`. Do not use the self-hosted Better Auth Prisma adapter or generate auth models into the application schema.
- Development dependencies: `prisma@7` and `dotenv`, alongside test tooling. Prisma CLI, client, and Neon adapter must remain on the same 7.x major.
- New routes and UI: Neon Managed Better Auth API handler, owner login/setup, dashboard, per-activity streak summary and month calendar, server actions for timer/activity/log mutations, and shared formatting helpers.
- Tests: duration and date helpers, DST and midnight interval splitting, streak edge cases, timer/transaction integration, cascade deletion, and calendar accessibility.
- New environment variables: pooled runtime database URL, direct database URL for migrations, Neon Auth base URL and cookie-signing secret, and application timezone.
- Existing starter `src/app/page.tsx`, layout metadata, and global styles are replaced with the tracker experience.
- Hosting requires a Neon Postgres project (using its Free plan quotas) in addition to Vercel; no separate backend service is introduced.
