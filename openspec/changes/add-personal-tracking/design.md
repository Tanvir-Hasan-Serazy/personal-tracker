# Design

## Context

The project is a greenfield Next.js 16.5 App Router application with React 19.3, Tailwind CSS 4, and `cacheComponents`, `partialPrefetching`, and the React Compiler enabled in `next.config.ts`. There is no application data model, authentication, or production database yet.

The product constraints are a single owner, email/password authentication, Neon Postgres, cumulative activity totals with optional targets, per-activity daily streaks, and one calorie/workout entry per calendar date. The app deploys as one Next.js application on Vercel. See `proposal.md` for motivation and `specs/` for the behavior contract.

Cumulative totals answer how much time was tracked but not which dates were worked, so streak tracking needs a small daily aggregate per activity. It is a separate capability from the unrelated calorie/workout daily log.

Next.js 16 specifics that shape the design:

- `cookies()` and `searchParams` are asynchronous request-time data.
- Middleware is now `proxy.ts`; proxy checks are optimistic and do not replace authorization inside pages and server-side mutations.
- With Cache Components enabled, request-time data is read inside a `<Suspense>` boundary.
- Server Actions are reachable by direct POST, so every action authenticates and validates independently of the UI.

## Goals / Non-Goals

**Goals:**

- Use Prisma ORM 7 with Neon Free and Neon Managed Better Auth, with compatible, reproducible package versions.
- Keep the app and auth handler in Next.js, with no separate backend service.
- Make timer accumulation atomic and server-authoritative, and keep daily logs timezone-correct.
- Record one daily entry per activity and local date from committed timer time, splitting intervals correctly across midnights and DST.
- Compute current and longest streaks with a GitHub-like one-day grace period for today, and show them in a per-activity month calendar.
- Support a single owner account without an open registration surface.
- Provide reproducible local setup and Vercel deployment with explicit database migrations.

**Non-Goals:**

- Self-hosting Better Auth or managing its authentication tables through Prisma.
- Multi-user accounts, sharing, roles, or multiple tracker owners.
- Offline/PWA support, session-by-session timer reporting, meal-level nutrition, workout sets/reps, or notifications.
- Manual streak backfilling, editing or unmarking completed dates, a combined all-activities calendar, or a year heatmap.
- Public registration, social login, email verification, or password-reset email delivery in v1.

## Decisions

### 1. Pin the Prisma major to 7 and use Neon’s adapter

Install the Prisma CLI and runtime packages on the same compatible major, together with Neon's managed-auth SDK:

```bash
npm install @neon/auth @prisma/client@7 @prisma/adapter-neon@7 zod server-only
npm install -D prisma@7 dotenv vitest
```

Use the lockfile to record exact resolved versions. Keep `prisma`, `@prisma/client`, and `@prisma/adapter-neon` on the same 7.x major.

Prisma 7 requires a driver adapter at runtime. Configure `PrismaClient` with `PrismaNeon` from `@prisma/adapter-neon`, use the Prisma schema's explicit generated-client output, and import `PrismaClient` from that generated output. Reuse a lazy global client in development to avoid hot-reload connection duplication.

**Why:** Neon’s Prisma integration documents `@prisma/adapter-neon` for Prisma 7 and serverless applications. **Alternative considered:** `@prisma/adapter-pg`; it is also documented by Better Auth, but Neon’s adapter is the provider-specific serverless path selected for this deployment.

### 2. Separate runtime and migration connection URLs

Use:

- `DATABASE_URL`: Neon pooled (`-pooler`) connection for runtime requests.
- `DATABASE_URL_UNPOOLED`: Neon direct connection for Prisma CLI migrations and introspection.

Prisma 7's `prisma.config.ts` (or the generated `prisma7.config.ts` for Prisma 7.10+) reads the direct URL for CLI operations. The runtime `PrismaNeon` adapter receives the pooled URL. Keep one Prisma config file only. Use `prisma migrate dev` locally and `prisma migrate deploy` for production; run migrations as a deployment step, not as a build side effect.

### 3. Keep managed authentication data outside the application Prisma schema

Neon Managed Better Auth owns and upgrades its authentication tables in the `neon_auth` schema. Do not generate Better Auth models, add auth tables to the application Prisma schema, or run Prisma migrations against Neon's managed auth schema. Prisma owns the tracker data and the owner-claim guard:

- `Activity`: UUID ID, name, cumulative `totalSeconds`, optional `targetSeconds`, nullable `timerStartedAt`, and timestamps.
- `ActivityDay`: composite primary key `(activityId, day)`, date-only `day`, positive `trackedSeconds`, timestamps, and a cascading relation to `Activity`.
- `DailyLog`: UUID ID, unique `logDate` (date-only), calorie integer, body-part string array, and timestamps.
- `OwnerSetupClaim`: a singleton application-owned record that atomically reserves the one allowed initial-owner registration.

Activity creation requires an explicit prior-progress value; a missing value is a validation error, not an implicit zero. Accept `0`, decimal hours such as `9.5`, or hours and minutes such as `9:30` (9 hours 30 minutes), reject seconds-bearing or malformed values, and normalize to whole seconds (decimal hours rounded to the nearest second). Apply the same duration formats to the optional target, which must remain positive. The database continues to store only whole seconds; hours are an input and display format.

Enforce exact activity-name uniqueness with a database constraint and additionally validate names case-insensitively in backend logic, so names differing only by case are rejected by normal application writes. The case-insensitive check is not protected against concurrent writes or other database write paths. Validate non-negative tracked time, positive daily tracked seconds, and bounded calories in backend logic rather than database check constraints. Enforce the single-running-timer rule through serialized transactional timer operations and conditional writes; do not add a partial unique database index for it. Structural constraints such as primary keys, foreign keys, cascade behavior, and daily-log date uniqueness remain database-enforced.

`ActivityDay` is a daily streak history, not a ledger for `Activity.totalSeconds`. Starting totals, absolute total corrections, and renames never create or alter daily rows. Its sum is not expected to reconcile with the cumulative total.

Prisma Migrate owns the application schema changes. Authentication data is accessed through Neon's Managed Better Auth SDK, not through Prisma auth models.

### 4. Use Neon Managed Better Auth with a single-owner registration lifecycle

Configure the server SDK with `createNeonAuth` from `@neon/auth/next/server`, using `NEON_AUTH_BASE_URL` and a 32+ character `NEON_AUTH_COOKIE_SECRET`. Mount the managed handler at `src/app/api/auth/[...path]/route.ts` using `auth.handler()`. Use the Neon Auth client SDK for login and logout UI.

Keep the initial-owner-only requirement. Enforce sign-up policy with Neon's signed `user.before_create` webhook and an atomic application-owned owner-claim guard; fail closed if webhook verification or the guard fails. Remove the registration UI after setup. Do not modify Neon-managed auth tables or rely solely on hiding a button or proxy checks. Verify concurrent initial sign-up attempts cannot establish multiple owners and document secure recovery if the first allowed attempt fails.

Use the Managed Better Auth session handling; do not implement a parallel session model. Keep login errors generic and configure trusted domains in Neon for deployed environments. The SDK signs its session cache cookie with `NEON_AUTH_COOKIE_SECRET`; keep this value server-only.

Protected Server Components and Server Actions use `auth.getSession()` and reject missing sessions. A Next.js 16 `src/proxy.ts` may provide an optimistic redirect, but it is not an authorization boundary. Put request-time session/database reads inside Suspense boundaries because Cache Components are enabled.

**Why:** Neon manages the auth service and auth schema alongside the database, reducing app-owned auth infrastructure while preserving email/password sign-in. A signed pre-create webhook plus an atomic owner claim preserves the single-owner requirement. **Alternative considered:** self-hosted Better Auth with Prisma models; rejected because the user enabled Neon Managed Better Auth.

### 5. Make the database authoritative for timer math

Start, stop, switch, and delete-running operations use Prisma transactions and conditional writes. Serialize timer mutations using a single-owner lock (for example a PostgreSQL advisory transaction lock issued through a parameterized raw query); the transaction logic is the enforcement mechanism for the single-running-timer rule.

- Start stops any other running activity by adding whole elapsed seconds from database time, then sets the selected activity's start time. Starting the already-running activity preserves its original start time.
- Stop conditionally adds whole elapsed seconds and clears the start time; a zero-row update reports that nothing was running.
- Switch uses the same transaction to stop the old timer and start the selected timer.
- Editing an activity's name, total, or target does not change its running timestamp.
- Deleting a running activity discards its unrecorded elapsed time and starts no other timer.

Stop and switch also split the committed interval into local-day segments and upsert the affected `ActivityDay` rows in the same transaction, so the cumulative total and daily streak records commit or roll back together. Starting a timer writes no daily rows, and a running timer does not mark a date until its time is committed.

The UI displays elapsed time from the persisted start timestamp and a server-provided render timestamp, then ticks locally after hydration. It does not persist a browser-owned interval.

### 6. Key daily logs by application-local date

Store one row per `logDate` and upsert by that unique date. Derive today's key and recent-seven-days keys from `APP_TIMEZONE` using `Intl.DateTimeFormat(...).formatToParts`; use date-only arithmetic for the recent list. Reject future dates using the same timezone-derived key. Validate calories and the fixed body-part list (`Legs`, `Back`, `Chest`, `Shoulders`, `Arms`, `Core`, `Glutes`, `Cardio`, `Full Body`) on the server and deduplicate selections before persistence.

Use `/?date=YYYY-MM-DD` for the selected daily-log date. The server page awaits `searchParams`, loads that entry, and renders the form; the GET selector works without JavaScript and may auto-submit as progressive enhancement.

### 7. Validate all mutations and keep the dashboard server-rendered

Use Zod schemas in a shared validation module for auth inputs, activities, calories, dates, and body parts. Server Actions authenticate first, validate input, perform a database operation, revalidate `/`, and return serializable field errors. Do not return raw database errors or secrets to the client.

The dashboard is a responsive, light editorial ledger: header, live timer, activity list and goals, per-activity streak summary and month calendar, daily check-in, and seven-day history. Use the existing Geist fonts, warm off-white paper, near-black ink, thin rules, a chartreuse accent, and tabular mono numerals. Use accessible labels, keyboard-operable controls, visible focus rings, progress-bar values, reduced-motion handling, and do not announce the clock every second.

### 8. Test core behavior and deployment

Use Vitest for pure duration/progress/date/validation, interval-splitting, and streak helpers. Verify database behavior against a Neon development branch or local PostgreSQL, including concurrent owner setup, timer mutations, daily-row writes, and cascade deletes. Before shipping run `npm run lint`, `npm run typecheck`, `npm test`, and `npm run build`, plus a manual auth/timer/daily-log/streak acceptance pass.

Neon Free is suitable for a personal tracker but is quota-limited. As of the current Neon pricing documentation, Free includes 1 GB storage per project, 100 CU-hours per project/month, and 5 GB public network transfer per project/month; compute scales to zero after five minutes idle. If quotas are exceeded, compute may suspend or writes may be blocked until the billing period resets or the plan changes. Re-check current quotas before deployment.

### 9. Store one daily aggregate row per activity and local date

`ActivityDay` uses a composite primary key of `(activityId, day)`, a date-only `day`, positive `trackedSeconds`, timestamps, and a foreign key to `Activity` with `onDelete: Cascade`. Backend validation requires `trackedSeconds > 0`; no database check constraint is used.

**Why:** the natural identity is “this activity on this date.” The composite key enforces one row per day and provides the lookup index without an unused surrogate ID. Cascade delete keeps streak data consistent when an activity is removed, and the positive check prevents empty rows from becoming completed days.

**Alternative considered:** a UUID ID plus a unique constraint. That adds a column and an index for no benefit because daily rows have no independent identity. An array of dates on `Activity` was rejected because it cannot aggregate seconds per day, query a month, or grow safely.

### 10. Split committed intervals at local midnights, preserving exact seconds

A pure helper takes the start and end instants plus `APP_TIMEZONE` and returns ordered `{ dateKey, seconds }` segments. The segments partition the same whole-second duration added to the activity total, so their sum matches exactly. Sub-second remainders are handled consistently at the boundary rather than rounded independently per segment.

The helper uses the existing `Intl.DateTimeFormat` timezone approach rather than fixed 24-hour arithmetic. Local day boundaries are found by date-key changes, so 23-hour and 25-hour DST days work. Date keys use `YYYY-MM-DD` and date-only arithmetic once the split is complete.

**Why:** a session from 23:30 to 00:30 must mark both dates, and a DST transition must not shift a day or lose seconds. `APP_TIMEZONE` is already the source of truth for calendar dates.

**Alternative considered:** attribute the entire session to its start date. Simpler, but a midnight-spanning session would miss the next day and could break a legitimate streak. **Alternative considered:** split with fixed 24-hour chunks. Incorrect on DST days.

### 11. Compute streaks in application code with a one-day grace period

For each activity, fetch its daily date keys and tracked seconds, then compute current and longest streaks with a pure helper. Longest streak is a single pass over sorted unique date keys. Current streak counts backward from today when today is complete, otherwise from yesterday when yesterday is complete, otherwise returns zero. Future date keys are ignored.

Date-key comparisons use UTC date-only arithmetic, not locale time instants, so the calculation is independent of DST and server timezone.

**Why:** a personal tracker has at most hundreds of rows per activity per year. Application code is simpler to test than SQL window functions or recursive CTEs, and the same data powers the calendar. If data volume ever grows, the helper's input can be replaced with a database aggregate without changing the UI contract.

**Alternative considered:** compute streaks in SQL. Efficient at large scale, but harder to test for the today/yesterday grace rule and unnecessary here.

### 12. Use one activity query and client-side month navigation

The protected dashboard query includes each activity's daily rows alongside its existing fields. The server converts Prisma date values to `YYYY-MM-DD` keys, computes current and longest streaks, and passes a compact day map plus the server-derived `todayKey` and current month key to the activity card. The calendar is a client component that changes months locally without a server round trip.

**Why:** month navigation stays instant, and all date-sensitive values come from the server's `APP_TIMEZONE`, avoiding browser-timezone hydration mismatches. The client never calls `new Date()` to decide “today” or the current month.

**Alternative considered:** a per-activity detail route with `?month=`. Cleaner for very large histories, but adds routing and a server request for each month change. A separate query per activity was rejected in favor of one grouped read for the small personal dataset.

### 13. Put a compact streak panel inside each activity card

Each activity shows “Current streak: N days” and “Longest streak: M days” with a calendar toggle. The month grid expands inside the card: Monday-first weeks, completed dates filled, today outlined even when incomplete, future dates muted, and empty past dates neutral. Previous and next controls stop at the current month; next is disabled there. Each date carries an accessible label with its date and tracked duration or empty state, so status is not conveyed by color alone.

**Why:** the dashboard already lists activities; keeping the calendar in context avoids a new route and extra navigation. Collapsing the grid keeps the ledger scannable when there are several activities.

**Alternative considered:** always-visible calendars. More immediate, but makes a multi-activity dashboard long and noisy.

### 14. Treat streak history as additive and non-backfillable

The initial application migration creates `ActivityDay`; no historical daily rows are reconstructed from starting totals or corrected totals. An activity's streak history begins with the first timer time committed after the feature is live. A timer already running when the feature deploys produces daily rows for its full interval when next stopped or switched.

Rollback is additive: drop `ActivityDay` and remove the streak UI; activity totals and timer state remain intact.

## Risks / Trade-offs

- **Neon Managed Better Auth owns its auth schema** -> Keep auth models and migrations out of the application Prisma schema; use the Neon SDK and supported webhook integration.
- **Neon Free quotas or scale-to-zero latency** -> Keep the app's workload small, use the pooled runtime URL, test cold-start behavior, monitor quotas, and document upgrade options.
- **Migrations fail through Neon's pooler** -> Configure Prisma CLI with `DATABASE_URL_UNPOOLED`; use the pooled URL only for application traffic.
- **Concurrent sign-ups race during owner setup** -> Validate Neon's signed `user.before_create` webhook, claim the sole owner slot atomically in an application-owned table, fail closed, and test concurrent attempts. Document secure recovery if the first allowed attempt fails.
- **Session checks can be omitted in an action** -> Centralize `requireSession()` and test every mutation with missing/invalid sessions; proxy redirects are only an optimization.
- **Serverless connection exhaustion** -> Use Neon pooling, a lazy singleton Prisma Client, and bounded adapter connections where supported.
- **Timer mutation races** -> Serialize timer writes in a transaction and enforce the one-running-timer invariant through transactional application logic; direct database writes that bypass this logic are outside the invariant.
- **Cumulative totals lack session audit history** -> Accepted; direct total correction remains available and session history can be added later.
- **A forgotten timer inflates streaks by marking every day it ran** -> Keep the running state visible in the timer UI; accept for v1 and consider a session cap or stale-timer warning in a later change.
- **Daily entries do not reconcile with `totalSeconds` after a manual correction** -> Document that daily rows are a streak history, not a ledger; never derive one from the other.
- **DST and local-midnight splitting are easy to get wrong** -> Keep the splitter pure, use date-key boundaries rather than fixed hours, and test spring-forward, fall-back, month, and year transitions.
- **Fetching all daily rows for all activities grows with history** -> Acceptable for a personal tracker; replace the input query with an aggregate if it becomes slow.
- **No manual backfill means a missed day cannot be repaired** -> State the limitation; a later change can add controlled backfill with its own audit rules.
- **Calendar density with many activities** -> Use collapsible panels and keep the summary visible.
- **Changing `APP_TIMEZONE` shifts today and future boundaries** -> Historical date keys remain stable; document that timezone changes are not retroactive.
- **Timezone misconfiguration** -> Validate `APP_TIMEZONE` at startup and fail with an explicit message.
- **Cache Components request-time reads** -> Keep session and database reads inside Suspense boundaries and verify `next build`.

## Migration Plan

This is a greenfield change; there is no data to migrate.

1. Create a Neon project on the Free plan and copy both pooled and direct connection strings.
2. Set `DATABASE_URL`, `DATABASE_URL_UNPOOLED`, `NEON_AUTH_BASE_URL`, `NEON_AUTH_COOKIE_SECRET`, and `APP_TIMEZONE` locally; document any `dotenv` loading needed by Prisma CLI.
3. Install the Prisma 7 packages and Neon Auth SDK, generate the application Prisma client, and confirm auth models remain outside the application schema.
4. Create and apply the initial application migration with Prisma Migrate against the direct Neon URL, including `ActivityDay`'s composite key, cascading foreign key, positive-seconds check, and the partial unique index that enforces at most one running activity; Neon Managed Better Auth owns its separate auth schema.
5. Start the app, establish the first owner account through the controlled setup flow, verify later registration is rejected, then create an activity with the existing total and confirm no daily rows are created from that total.
6. Deploy to Vercel with both Neon URLs and Neon Auth variables. Add the production domain to Neon's trusted domains and run `prisma migrate deploy` against the direct URL before or as a controlled pre-deploy step; never run migration generation from the production build.
7. Smoke-test login, a timer start/stop that creates a daily row, a cross-midnight or seeded second-day run that updates streak counts, month navigation, a daily-log save, reload persistence, logout, and the Neon pooled runtime connection.

Rollback is a Vercel redeploy of the previous build. The initial schema is additive; restore a Neon branch/snapshot if a bad data migration occurs. Dropping `ActivityDay` removes streak history but leaves activity totals intact. Keep Prisma migration files in version control and do not edit already-applied production migrations.
