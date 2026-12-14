# Personal Tracker

Private activity, time, streak, and daily-log tracking for one owner.

## Local setup

### Requirements

- Node.js and npm
- A Neon Postgres database reachable from the local app
- A Google account with 2-Step Verification and an App Password if password-reset emails are needed

### Environment

Copy `.env.example` to `.env` and fill in the values:

- `DATABASE_URL`: Neon pooled connection used by the application at runtime.
- `DATABASE_URL_UNPOOLED`: Neon direct connection used by Prisma migrations.
- `BETTER_AUTH_URL`: the application origin (`http://localhost:3000` for local development).
- `BETTER_AUTH_SECRET`: a stable random secret of at least 32 characters. Keep it private and use the same value across instances of the same environment.
- `GMAIL_USER` and `GMAIL_APP_PASSWORD`: your Gmail address and Google App Password (not your regular password).
- `AUTH_EMAIL_FROM`: a sender name/address using the same Gmail address as `GMAIL_USER`.
- `APP_TIMEZONE`: timezone used to attribute activity time and daily records.

The app uses self-hosted Better Auth with Neon Postgres. Initial signup is handled by the application and does not require Neon to call a local webhook, so no public tunnel is needed. The local app still needs outbound network access to reach the Neon database. Password-reset email delivery uses Gmail SMTP and requires outbound network access.

For production, set `BETTER_AUTH_URL` to the exact public application origin, use a separate strong `BETTER_AUTH_SECRET`, and configure Gmail credentials for the account that sends reset emails. Better Auth uses secure cookies in production.

### Database

The Better Auth migration is additive and creates only auth tables, indexes, and foreign keys. Review the pending migration state and SQL before applying it:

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

### Run and verify

```bash
npm install
npm run db:generate
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). If no owner exists, create the owner account there. Subsequent public signup attempts are blocked. Sign-in, sign-out, and password recovery are available from the auth pages.

Run checks with:

```bash
npm test
npm run typecheck
npm run lint
```

## Time tracking and daily attribution

- **Application timezone (`APP_TIMEZONE`)**: Calendar dates for timer attribution and daily tracking use `APP_TIMEZONE` (defaulting to `UTC` if omitted). Changing `APP_TIMEZONE` affects future timer commits and date boundaries without retroactively rewriting existing `ActivityDay` rows.
- **When daily rows are recorded**: `ActivityDay` rows are written only when a running timer is stopped or switched to another activity, inside the same serializable database transaction that adds elapsed whole seconds to `Activity.totalSeconds` and clears `timerStartedAt`.
- **No mark while running**: Starting a timer, calling start on the already-running activity (a no-op), or stopping an inactive timer writes no `ActivityDay` rows. A running timer does not mark today complete until it is stopped or switched.
- **Midnight and DST splitting**: Committed intervals (`timerStartedAt` to database `CURRENT_TIMESTAMP`) are partitioned at `APP_TIMEZONE` local midnights, handling multi-day runs, month/year boundaries, and 23-hour spring-forward / 25-hour fall-back DST days. Segment seconds always sum to the exact whole seconds added to `Activity.totalSeconds`; durations under one whole second produce no `ActivityDay` row.
- **Multiple sessions and deletion**: Multiple sessions committed on the same local date increment the same `(activityId, day)` row. Deleting an activity cascades and removes its `ActivityDay` history.
- **No-backfill limitation**: `ActivityDay` tracks daily streak history, not an accounting ledger for `Activity.totalSeconds`. Creating an activity with an existing starting total (such as `9.5` or `9:30`), correcting `totalSeconds`, or renaming an activity never creates, modifies, or backfills `ActivityDay` rows.
