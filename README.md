# Personal Tracker

Private activity, time, streak, and daily-log tracking for one owner.

## Local setup

### Requirements

- Node.js 20.9 or newer and npm
- A Neon Postgres database reachable from the local app
- A Google account with 2-Step Verification and an App Password if password-reset emails are needed

### Environment

Create an untracked `.env` file in the repository root and set:

| Variable | Purpose | Local example / rule |
| --- | --- | --- |
| `DATABASE_URL` | Pooled Neon Postgres URL used by the runtime Prisma adapter. | Choose the pooled URL; its host contains `-pooler`. |
| `DATABASE_URL_UNPOOLED` | Direct Postgres URL used by Prisma CLI migrations. | Choose the direct URL; do not use a pooler here. |
| `BETTER_AUTH_URL` | Canonical origin for Better Auth and trusted-origin checks. | `http://localhost:3000` locally; exact HTTPS origin in production. |
| `BETTER_AUTH_SECRET` | Better Auth signing/encryption secret. | Generate a unique value of at least 32 characters; never commit it. |
| `APP_TIMEZONE` | Timezone for date attribution and check-ins. | Use an IANA name such as `America/New_York`; defaults to `UTC`. |
| `GMAIL_USER` | Gmail account used for reset messages. | Required only when password-reset email is enabled. |
| `GMAIL_APP_PASSWORD` | Gmail App Password, not the normal account password. | Required only when password-reset email is enabled. |
| `AUTH_EMAIL_FROM` | Display name/address for reset messages. | Must resolve to the same address as `GMAIL_USER`. |

The project currently uses **self-hosted Better Auth** with Neon Postgres. Authentication tables are application-owned and managed by Prisma migrations. Initial owner setup runs through the server action and an atomic owner-claim row; later public signup is blocked. There is no Neon Managed Auth webhook, and local setup does not need a public tunnel. The app needs outbound access to Neon; password-reset mail also needs outbound SMTP access.

For production, set `BETTER_AUTH_URL` to the exact public app origin and use a separate strong `BETTER_AUTH_SECRET`. Better Auth uses secure, HTTP-only cookies for HTTPS deployments. See [Vercel + Neon deployment](docs/deployment-vercel-neon.md) before deploying.

### Prisma 7 compatibility

Keep `prisma`, `@prisma/client`, and `@prisma/adapter-neon` on the same **7.x major**. This lockfile currently resolves all three to **7.10.1**. Do not independently upgrade one package to Prisma 8; upgrade the CLI, client, and Neon adapter together after checking compatibility.

### Database

The schema and migrations include tracker and Better Auth tables. Before applying migrations to an existing database, inspect its migration history and actual tables:

```bash
npx prisma migrate status
```

Apply migrations only to the intended database/branch:

```bash
npm run db:migrate:deploy
```

The repository may contain older tracker migrations that have not been recorded as applied in a particular database. If `migrate status` reports pending migrations or a mismatch, inspect the target branch's actual tables and migration history before applying anything; do not resolve drift by resetting a database that contains tracker data.

Generate the Prisma client after schema changes:

```bash
npm run db:generate
```

For a fresh local database, use `npm run db:migrate` to create and apply a development migration. For an existing or deployment database, use the reviewed migrations with `npm run db:migrate:deploy`; do not reset a database containing tracker data to work around drift.

### Run and verify

```bash
npm install
npm run db:generate
npm run db:migrate
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). If no owner exists, create the owner account there. Subsequent public signup attempts are blocked. Sign-in and sign-out are available from the auth pages. Password reset requires the Gmail variables above.

Run the application checks with:

```bash
npm run lint
npm run typecheck
npm test
npx prisma validate
npx prisma generate
npm run build
```

The Neon concurrency integration test is opt-in. Run it only against a disposable branch by setting `NEON_TEST_DATABASE_URL` and setting `NEON_TEST_CONFIRM_DISPOSABLE_BRANCH` to `I confirm this is a disposable Neon branch`.

## Time tracking and daily attribution

- **Application timezone (`APP_TIMEZONE`)**: Calendar dates for timer attribution and daily tracking use `APP_TIMEZONE` (defaulting to `UTC` if omitted). Changing `APP_TIMEZONE` affects future timer commits and date boundaries without retroactively rewriting existing `ActivityDay` rows.
- **When daily rows are recorded**: `ActivityDay` rows are written only when a running timer is stopped or switched to another activity, inside the same serializable database transaction that adds elapsed whole seconds to `Activity.totalSeconds` and clears `timerStartedAt`.
- **No mark while running**: Starting a timer, calling start on the already-running activity (a no-op), or stopping an inactive timer writes no `ActivityDay` rows. A running timer does not mark today complete until it is stopped or switched.
- **Midnight and DST splitting**: Committed intervals (`timerStartedAt` to database `CURRENT_TIMESTAMP`) are partitioned at `APP_TIMEZONE` local midnights, handling multi-day runs, month/year boundaries, and 23-hour spring-forward / 25-hour fall-back DST days. Segment seconds always sum to the exact whole seconds added to `Activity.totalSeconds`; durations under one whole second produce no `ActivityDay` row.
- **Multiple sessions and deletion**: Multiple sessions committed on the same local date increment the same `(activityId, day)` row. Deleting an activity cascades and removes its `ActivityDay` history.
- **No-backfill limitation**: `ActivityDay` tracks daily streak history, not an accounting ledger for `Activity.totalSeconds`. Creating an activity with an existing starting total (such as `9.5` or `9:30`), correcting `totalSeconds`, or renaming an activity never creates, modifies, or backfills `ActivityDay` rows.

## Activity streaks

- **Complete date**: A local calendar date is complete for an activity when at least one whole second has been committed to its `ActivityDay` row by stopping or switching its timer.
- **Current streak**: The number of consecutive complete dates ending today when today is complete, or yesterday when today is not yet complete. This one-day grace period keeps yesterday's streak alive while today's timer has not been committed yet. If neither today nor yesterday is complete, the current streak is 0.
- **Longest streak**: The largest consecutive run of complete dates in the activity's history up to today. Gaps split runs; tied runs have the same longest value. Future dates are ignored.

For example, if today is 14 December and 12–13 December are complete but today is not, the current streak is 2. If 14 December is then committed, it becomes 3. If only 12 and 14 December are complete, the gap makes the current streak 1 (assuming today is the 14th). Streaks are calculated independently for each activity using `APP_TIMEZONE`; calendar date keys are compared as dates, so month/year boundaries do not break consecutive runs. Starting totals and manual total corrections do not count as complete dates.
