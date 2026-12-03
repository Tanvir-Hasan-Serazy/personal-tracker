# Design

## Context

The project is a greenfield Next.js 16.5 App Router application with React 19.3, Tailwind CSS 4, and `cacheComponents`, `partialPrefetching`, and the React Compiler enabled in `next.config.ts`. There is no application data model, authentication, or production database yet.

The product constraints are a single owner, email/password authentication, Neon Postgres, cumulative activity totals with optional targets, and one calorie/workout entry per calendar date. The app deploys as one Next.js application on Vercel. See `proposal.md` for motivation and `specs/` for the behavior contract.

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
- Support a single owner account without an open registration surface.
- Provide reproducible local setup and Vercel deployment with explicit database migrations.

**Non-Goals:**

- Self-hosting Better Auth or managing its authentication tables through Prisma.
- Multi-user accounts, sharing, roles, or multiple tracker owners.
- Offline/PWA support, session-by-session timer reporting, meal-level nutrition, workout sets/reps, or notifications.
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
- `DailyLog`: UUID ID, unique `logDate` (date-only), calorie integer, body-part string array, and timestamps.
- `OwnerSetupClaim`: a singleton application-owned record that atomically reserves the one allowed initial-owner registration.

Activity creation requires an explicit prior-progress value; a missing value is a validation error, not an implicit zero. Accept `0`, decimal hours such as `9.5`, or hours and minutes such as `9:30` (9 hours 30 minutes), reject seconds-bearing or malformed values, and normalize to whole seconds (decimal hours rounded to the nearest second). Apply the same duration formats to the optional target, which must remain positive. The database continues to store only whole seconds; hours are an input and display format.

Use database constraints/migrations for unique case-insensitive activity names, at most one running activity, non-negative tracked time, and bounded calories. If a Prisma schema feature cannot express a partial unique index, add it as reviewed SQL in a Prisma migration and verify it remains in the generated migration history.

Prisma Migrate owns the application schema changes. Authentication data is accessed through Neon's Managed Better Auth SDK, not through Prisma auth models.

### 4. Use Neon Managed Better Auth with a single-owner registration lifecycle

Configure the server SDK with `createNeonAuth` from `@neon/auth/next/server`, using `NEON_AUTH_BASE_URL` and a 32+ character `NEON_AUTH_COOKIE_SECRET`. Mount the managed handler at `src/app/api/auth/[...path]/route.ts` using `auth.handler()`. Use the Neon Auth client SDK for login and logout UI.

Keep the initial-owner-only requirement. Enforce sign-up policy with Neon's signed `user.before_create` webhook and an atomic application-owned owner-claim guard; fail closed if webhook verification or the guard fails. Remove the registration UI after setup. Do not modify Neon-managed auth tables or rely solely on hiding a button or proxy checks. Verify concurrent initial sign-up attempts cannot establish multiple owners and document secure recovery if the first allowed attempt fails.

Use the Managed Better Auth session handling; do not implement a parallel session model. Keep login errors generic and configure trusted domains in Neon for deployed environments. The SDK signs its session cache cookie with `NEON_AUTH_COOKIE_SECRET`; keep this value server-only.

Protected Server Components and Server Actions use `auth.getSession()` and reject missing sessions. A Next.js 16 `src/proxy.ts` may provide an optimistic redirect, but it is not an authorization boundary. Put request-time session/database reads inside Suspense boundaries because Cache Components are enabled.

**Why:** Neon manages the auth service and auth schema alongside the database, reducing app-owned auth infrastructure while preserving email/password sign-in. A signed pre-create webhook plus an atomic owner claim preserves the single-owner requirement. **Alternative considered:** self-hosted Better Auth with Prisma models; rejected because the user enabled Neon Managed Better Auth.

### 5. Make the database authoritative for timer math

Start, stop, switch, and delete-running operations use Prisma transactions and conditional writes. Serialize timer mutations using a single-owner lock (for example a PostgreSQL advisory transaction lock issued through a parameterized raw query) and retain a database uniqueness constraint/index as a second guard.

- Start stops any other running activity by adding whole elapsed seconds from database time, then sets the selected activity's start time. Starting the already-running activity preserves its original start time.
- Stop conditionally adds whole elapsed seconds and clears the start time; a zero-row update reports that nothing was running.
- Switch uses the same transaction to stop the old timer and start the selected timer.
- Editing an activity's name, total, or target does not change its running timestamp.
- Deleting a running activity discards its unrecorded elapsed time and starts no other timer.

The UI displays elapsed time from the persisted start timestamp and a server-provided render timestamp, then ticks locally after hydration. It does not persist a browser-owned interval.

### 6. Key daily logs by application-local date

Store one row per `logDate` and upsert by that unique date. Derive today's key and recent-seven-days keys from `APP_TIMEZONE` using `Intl.DateTimeFormat(...).formatToParts`; use date-only arithmetic for the recent list. Reject future dates using the same timezone-derived key. Validate calories and the fixed body-part list (`Legs`, `Back`, `Chest`, `Shoulders`, `Arms`, `Core`, `Glutes`, `Cardio`, `Full Body`) on the server and deduplicate selections before persistence.

Use `/?date=YYYY-MM-DD` for the selected daily-log date. The server page awaits `searchParams`, loads that entry, and renders the form; the GET selector works without JavaScript and may auto-submit as progressive enhancement.

### 7. Validate all mutations and keep the dashboard server-rendered

Use Zod schemas in a shared validation module for auth inputs, activities, calories, dates, and body parts. Server Actions authenticate first, validate input, perform a database operation, revalidate `/`, and return serializable field errors. Do not return raw database errors or secrets to the client.

The dashboard is a responsive, light editorial ledger: header, live timer, activity list and goals, daily check-in, and seven-day history. Use the existing Geist fonts, warm off-white paper, near-black ink, thin rules, a chartreuse accent, and tabular mono numerals. Use accessible labels, keyboard-operable controls, visible focus rings, progress-bar values, reduced-motion handling, and do not announce the clock every second.

### 8. Test core behavior and deployment

Use Vitest for pure duration/progress/date/validation helpers. Verify database behavior against a Neon development branch or local PostgreSQL, including concurrent owner setup and timer mutations. Before shipping run `npm run lint`, `npm run typecheck`, `npm test`, and `npm run build`, plus a manual auth/timer/daily-log acceptance pass.

Neon Free is suitable for a personal tracker but is quota-limited. As of the current Neon pricing documentation, Free includes 1 GB storage per project, 100 CU-hours per project/month, and 5 GB public network transfer per project/month; compute scales to zero after five minutes idle. If quotas are exceeded, compute may suspend or writes may be blocked until the billing period resets or the plan changes. Re-check current quotas before deployment.

## Risks / Trade-offs

- **Neon Managed Better Auth owns its auth schema** -> Keep auth models and migrations out of the application Prisma schema; use the Neon SDK and supported webhook integration.
- **Neon Free quotas or scale-to-zero latency** -> Keep the app's workload small, use the pooled runtime URL, test cold-start behavior, monitor quotas, and document upgrade options.
- **Migrations fail through Neon's pooler** -> Configure Prisma CLI with `DATABASE_URL_UNPOOLED`; use the pooled URL only for application traffic.
- **Concurrent sign-ups race during owner setup** -> Validate Neon's signed `user.before_create` webhook, claim the sole owner slot atomically in an application-owned table, fail closed, and test concurrent attempts. Document secure recovery if the first allowed attempt fails.
- **Session checks can be omitted in an action** -> Centralize `requireSession()` and test every mutation with missing/invalid sessions; proxy redirects are only an optimization.
- **Serverless connection exhaustion** -> Use Neon pooling, a lazy singleton Prisma Client, and bounded adapter connections where supported.
- **Timer mutation races** -> Serialize timer writes in a transaction and enforce the one-running-timer invariant at the database layer.
- **Cumulative totals lack session audit history** -> Accepted; direct total correction remains available and session history can be added later.
- **Timezone misconfiguration** -> Validate `APP_TIMEZONE` at startup and fail with an explicit message.
- **Cache Components request-time reads** -> Keep session and database reads inside Suspense boundaries and verify `next build`.

## Migration Plan

This is a greenfield change; there is no data to migrate.

1. Create a Neon project on the Free plan and copy both pooled and direct connection strings.
2. Set `DATABASE_URL`, `DATABASE_URL_UNPOOLED`, `NEON_AUTH_BASE_URL`, `NEON_AUTH_COOKIE_SECRET`, and `APP_TIMEZONE` locally; document any `dotenv` loading needed by Prisma CLI.
3. Install the Prisma 7 packages and Neon Auth SDK, generate the application Prisma client, and confirm auth models remain outside the application schema.
4. Create and apply the initial application migration with Prisma Migrate against the direct Neon URL; Neon Managed Better Auth owns its separate auth schema.
5. Start the app, establish the first owner account through the controlled setup flow, verify later registration is rejected, then create an activity with the existing total.
6. Deploy to Vercel with both Neon URLs and Neon Auth variables. Add the production domain to Neon's trusted domains and run `prisma migrate deploy` against the direct URL before or as a controlled pre-deploy step; never run migration generation from the production build.
7. Smoke-test login, a timer start/stop, a daily-log save, reload persistence, logout, and the Neon pooled runtime connection.

Rollback is a Vercel redeploy of the previous build. The initial schema is additive; restore a Neon branch/snapshot if a bad data migration occurs. Keep Prisma migration files in version control and do not edit already-applied production migrations.
