# Tasks

## 1. Foundation and Prisma 7 / Neon

- [x] 1.1 Use `@neon/auth` with `@prisma/client@7`, `@prisma/adapter-neon@7`, `zod`, and `server-only`; remove unused self-hosted `better-auth` and `@better-auth/prisma-adapter` dependencies, retain `prisma@7`, `dotenv`, and `vitest` as development dependencies, and verify the dependency tree and matching Prisma majors.
- [x] 1.2 Add Prisma 7 configuration, `prisma/schema.prisma` with an explicit generated client output path, and `.env` values for `DATABASE_URL`, `DATABASE_URL_UNPOOLED`, `NEON_AUTH_BASE_URL`, `NEON_AUTH_COOKIE_SECRET`, and `APP_TIMEZONE`; verify Prisma CLI reads the direct URL and the runtime client requires the pooled URL.
- [x] 1.3 Add scripts for Prisma client generation, local migration, production migration deploy, tests, and type checking; verify `npm run typecheck` and `npx prisma validate` succeed.
- [x] 1.4 Implement a lazy singleton Prisma Client configured with `PrismaNeon` from `@prisma/adapter-neon@7`; verify one client is reused across development module reloads and a query succeeds using a Neon pooled connection.
- [x] 1.5 Confirm Neon Managed Better Auth is enabled on the intended branch and keep its `neon_auth` schema Neon-managed; verify the canonical Prisma schema contains only application-owned models and `npx prisma generate` succeeds without generated auth models.
- [x] 1.6 Add activity, activity-day, daily-log, and owner-claim Prisma models; enforce exact activity-name uniqueness in the database and case-insensitive duplicate validation in backend logic; enforce calorie/time bounds, positive daily seconds, and at most one running activity in backend logic and transactional timer operations; add the `(activityId, day)` primary key with cascade delete and other structural unique constraints; verify `npx prisma validate` and `npx prisma generate` succeed.
- [x] 1.7 Create and apply the initial application migration against a Neon development branch; verify structural constraints exist, duplicate daily rows are rejected, invalid calorie/time values are rejected by backend validation, deleting an activity cascades its daily rows, and concurrent timer operations leave no more than one activity running.

## 2. App Shell and Neon Managed Better Auth

- [x] 2.1 Configure the Neon Managed Better Auth server SDK with `NEON_AUTH_BASE_URL` and `NEON_AUTH_COOKIE_SECRET`; verify email/password auth loads server-side without exposing secrets to client code.
- [x] 2.2 Add the Neon Managed Better Auth API route at `src/app/api/auth/[...path]/route.ts` using `auth.handler()` and a typed client from `@neon/auth/next`; verify sign-in and sign-out requests reach the managed handler.
- [x] 2.3 Implement controlled initial owner setup using Neon's signed `user.before_create` webhook and an atomic application-owned owner-claim guard; add automated tests for first claim, concurrent claims, later sign-up rejection, and fail-closed signature errors; document recovery from a failed first attempt.
- [x] 2.4 Verify the owner setup against a disposable Neon development branch using a publicly reachable HTTPS endpoint (for local development, expose the app through a temporary HTTPS tunnel); verify the first signup succeeds, concurrent setup creates at most one owner, later sign-ups fail closed, invalid signatures do not claim the owner slot, and documented recovery restores setup only when no owner account exists.
- [x] 2.5 Build owner login and logout UI with generic credential errors; verify correct credentials create a session, incorrect credentials do not, logout clears the session, and registration is not available after setup.
- [x] 2.6 Add a centralized server-side session helper based on Neon Managed Better Auth's `auth.getSession()`; protect every tracker Server Component and Server Action, and verify anonymous page and mutation requests are rejected even if they bypass the UI or proxy.
- [x] 2.7 Replace starter metadata and global styles with the light "personal ledger" design, app header, and mobile layout; verify starter content is gone and the shell reflows at mobile and desktop widths.
- [x] 2.8 Build the protected dashboard shell with session/database reads inside Suspense boundaries and a loading fallback; verify anonymous requests redirect to sign-in and `npm run build` passes with Cache Components enabled.
- [x] 2.9 Add dashboard error handling for session or database failures; verify a forced data-layer error shows a recovery state without exposing SQL, secrets, or raw stack traces.

## 3. Time Tracking

- [x] 3.1 Implement and test duration parsing/formatting, running-clock display, and target-progress helpers; verify parsing of 0, decimal hours, and `h:mm` values, zero seconds, under one hour, hundreds of hours, over-target progress, and remaining-time calculations.
- [x] 3.2 Implement Zod schemas for activity name, an explicit starting total, and optional target; verify blank, duplicate-trimmed, negative, non-numeric, malformed, and seconds-bearing values fail, 0 is accepted, equivalent decimal and `h:mm` inputs normalize to the same whole-second value, and zero targets fail while positive targets pass.
- [x] 3.3 Implement Prisma activity queries and mutations (list, create, update, delete) with exact database uniqueness, case-insensitive backend duplicate validation, and absolute total corrections; verify exact and case-only duplicate names are rejected, an explicit starting total (including 0) persists exactly, and corrected totals persist in Neon.
- [x] 3.4 Implement transactional start, stop, and switch operations using database time, serialized writes, conditional updates, and the single-running-timer invariant; verify stopping a timer seeded two hours in the past adds exactly two hours and concurrent starts leave no more than one timer running.
- [x] 3.5 Implement authenticated and validated activity/timer Server Actions with `revalidatePath("/")`; verify unauthenticated calls fail and invalid input leaves database state unchanged.
- [x] 3.6 Build the live timer component using persisted start time and a server-provided render timestamp, with a one-second client tick and pending states; verify reload persistence, no hydration warning, and unchanged start time after activity edits.
- [x] 3.7 Build activity add/edit/delete controls with an explicit prior-progress field on creation (no silent zero default), an editable current total on edit, cumulative totals, optional target progress, completion state, and empty state; verify a missing starting total is rejected, 0/9.5/9:30 inputs display as 0h/9h30m/9h30m, 400h/500h displays 80%, edits recalculate progress, deletion removes the activity, and an empty list prompts creation.
- [x] 3.8 Implement a pure `APP_TIMEZONE` interval splitter returning ordered `{ dateKey, seconds }` segments; verify same-day, exact-midnight, multi-day, month/year, DST spring-forward and fall-back, zero/sub-second durations, and that segment seconds sum to the elapsed whole seconds added to the activity.
- [x] 3.9 Extend the stop/switch transaction to upsert `ActivityDay` by `(activityId, day)` with incrementing seconds inside the same transaction; verify stop, switch, multiple sessions on one date, cross-midnight, no writes on start or a running-timer no-op, rollback leaves no partial rows, a running timer does not mark today, and delete cascade.
- [x] 3.10 Document daily attribution rules and the no-backfill limitation in `README.md`; verify the documented behavior matches the timer and migration tests.
- [x] 3.11 Run the timer and daily-attribution acceptance scenarios (activity creation with 0, 9.5, and 9:30 starting totals, missing starting-total rejection, start, switch, stop, reload while running, total correction, goal completion, delete running activity, cross-midnight split, multiple sessions aggregating on one date); verify expected cumulative seconds, correct `ActivityDay` rows, and at most one running timer after each scenario.

## 4. Daily Log

- [x] 4.1 Implement timezone-aware date helpers for today's date, recent seven date keys, and future-date checks; verify tests cover a non-UTC midnight crossing and a month boundary.
- [x] 4.2 Implement and test Zod schemas for calories, body parts, and dates; verify 0, 2,150, and 100,000 are accepted, invalid calorie values and future dates are rejected, and body-part selections are deduplicated.
- [x] 4.3 Implement Prisma daily-log queries and date-keyed upsert; verify saving one date twice leaves one row with the latest values and a missing date loads as empty.
- [x] 4.4 Implement the authenticated daily-log Server Action with validation, upsert, and revalidation; verify anonymous saves are rejected and a valid save refreshes the displayed entry.
- [x] 4.5 Build the date-driven daily check-in (`/?date=YYYY-MM-DD`), calorie input, body-part checkbox chips, save button, and seven-day history with unlogged states; verify date selection, create/update, no-body-part save, and history rendering.
- [x] 4.6 Run daily-log acceptance scenarios (today save, same-date edit, past-date load, multiple body parts, duplicate prevention, future-date rejection, reverse chronological history); verify persisted rows match displayed values.

## 5. Activity Streaks

- [x] 5.1 Implement pure current and longest streak helpers from ordered date keys; verify today complete, yesterday-only grace, gap reset, no dates, tied runs, future dates ignored, and month/year boundaries.
- [x] 5.2 Include all `ActivityDay` rows for visible activities in the dashboard read, group them by activity, convert date values to `YYYY-MM-DD`, and compute current and longest streaks server-side; verify one grouped query with no per-activity N+1, new activities default to 0/0 with an empty day map, multiple activities stay separate, and deleting an activity removes its days.
- [x] 5.3 Document current and longest streak definitions and the today/yesterday grace rule in `README.md`; verify the documented examples match the helper tests.
- [x] 5.4 Build the client month calendar with server-provided `todayKey` and current month key, a Monday-first grid, completed/today/future/empty states, previous and next navigation capped at the current month, per-date accessible labels, and keyboard-operable controls; verify the browser date is not used for today or month selection and no hydration warnings appear.
- [x] 5.5 Add the current/longest streak summary and calendar toggle to each activity card; verify multiple activities keep separate streaks, a new activity shows 0/0 and an empty calendar, expansion works on mobile and desktop, and the existing timer/progress layout is unchanged.
- [x] 5.6 Verify calendar accessibility and responsiveness: keyboard-only navigation, visible focus, screen-reader labels for complete, empty, and future dates, status not conveyed by color alone, and layouts at 360px, 768px, and 1440px.
- [x] 5.7 Run the streak acceptance scenarios: first complete day (current 1), second consecutive day (current 2), gap resets, current versus longest with ties, cross-midnight split, switch, month navigation, delete activity, starting total or correction creates no days, today-not-complete grace, timezone midnight, and multiple activities; verify displayed totals, calendars, and streaks match stored `ActivityDay` rows.

## 6. Integration and Quality

- [ ] 6.1 Compose the timer, activities, streak summaries and calendars, daily check-in, and recent history into the responsive dashboard; verify layout at 360px, 768px, and 1440px widths.
- [ ] 6.2 Complete accessibility checks for labels, keyboard operation, focus rings, progress values, reduced motion, and contrast; verify keyboard-only usage and a Lighthouse accessibility audit.
- [x] 6.3 Run the security pass for the documented self-hosted Better Auth architecture: verify protected tracker actions require a session, sign-in and owner-setup inputs are validated, production cookies are secure/HTTP-only, public post-setup signup is blocked and owner setup is atomic, and secret values are not emitted in client bundles. No Neon webhook is used in this architecture; direct signup is blocked at the auth route and initial owner setup is handled by the server action.
- [x] 6.4 Run `npm run lint`, `npm run typecheck`, `npm test`, `npx prisma validate`, `npx prisma generate`, and `npm run build`; verify all pass with no ignored or skipped failing checks. The opt-in Neon concurrency integration test remains skipped unless a disposable branch is explicitly configured.
- [x] 6.5 Run the complete production-mode manual acceptance pass (`npm run build` and `npm start`): owner setup, sign-in, activity creation with an explicit starting total (0 or prior progress in decimal/`h:mm` form), start/switch/stop, reload persistence, target completion, streak update on stop, calendar month navigation, daily-log create/update, recent history, registration rejection, and logout.

## 7. Documentation and Neon Deployment

- [x] 7.1 Update `README.md` with prerequisites, exact compatible Prisma 7 package majors, the project's self-hosted Better Auth setup, Neon pooled/direct URL purposes, required environment variables, local migration commands, testing scripts, timezone behavior, daily attribution, streak definitions, and the no-backfill limitation.
- [x] 7.2 Add a Vercel + Neon Free deployment guide covering current plan quotas, pooled runtime URL, direct migration URL, Better Auth URL/secret and trusted origin, controlled first-owner setup, and `prisma migrate deploy`; verify commands and variables match the project configuration.
- [x] 7.3 Smoke-test the production build against a disposable Neon branch using the pooled runtime URL and direct migration URL; verify sign-in, timer accumulation, daily streak records, calendar navigation, daily-log persistence, logout, and migration deploy.

## Workflow follow-up

- Review the implementation against the four spec deltas (`time-tracking`, `activity-streaks`, `daily-log`, and `single-user-auth`) and resolve any gaps before archiving.
- Archive the change with `openspec archive add-personal-tracking` after the owner accepts the implemented app.

## Deferred final hardening

- [ ] Add database-level defense-in-depth constraints for non-negative activity totals, positive optional targets, positive `ActivityDay.trackedSeconds`, bounded calories, and at most one running activity; create and apply a follow-up migration only after the application features and acceptance pass are complete, and verify invalid direct database writes are rejected.
