# Deploy Personal Tracker with Vercel and Neon

This guide deploys the current application: Next.js, self-hosted Better Auth,
Prisma ORM 7, and Neon Postgres. It does **not** use Neon Managed Auth.

## Before you start

- A Vercel project connected to this repository.
- A Neon project with a production branch and a separate disposable preview
  branch. Do not point Preview deployments or integration tests at production.
- The public production URL you will use for the app, for example
  `https://tracker.example.com`.
- A Gmail App Password only if password-reset email delivery is required.

Use the Neon Console's **Connect** dialog to copy both connection strings for
the intended branch:

- **Pooled** (hostname includes `-pooler`) for `DATABASE_URL`. The app uses
  `PrismaNeon` and this URL at runtime.
- **Direct** (hostname does not include `-pooler`) for
  `DATABASE_URL_UNPOOLED`. Prisma CLI uses this URL for migrations.

Do not swap these URLs: transaction pooling is appropriate for serverless
runtime traffic, while schema migrations should use a direct connection.

## Current free-plan limits

Plan limits can change; re-check the linked pricing pages before relying on
them. As checked on 24 December 2026:

- **Neon Free:** up to 100 projects; 100 compute-hours per project per month;
  1 GB storage per project; 5 GB egress per project per month. Compute scales
  down when idle. Reaching compute or egress limits can suspend compute until
  reset; writes that increase storage can fail above the storage limit.
- **Vercel Hobby:** the published fair-use guideline includes 10 GB of Fast
  Origin Transfer; the general limits page lists a 45-minute maximum build
  time per deployment. Hobby usage is capped rather than billed as overage.

Sources: [Neon pricing](https://neon.com/pricing),
[Vercel pricing](https://vercel.com/pricing),
[Vercel limits](https://vercel.com/docs/limits), and
[Vercel fair-use guidelines](https://vercel.com/docs/limits/fair-use-guidelines).

## Configure Vercel environment variables

Add the variables in **Vercel → Project → Settings → Environment Variables**.
Keep Preview separate from Production. Do not prefix secrets with
`NEXT_PUBLIC_`.

| Variable | Production | Preview |
| --- | --- | --- |
| `DATABASE_URL` | Pooled URL for the production Neon branch. | Pooled URL for the disposable preview branch. |
| `DATABASE_URL_UNPOOLED` | Direct URL for the production Neon branch. | Direct URL for the disposable preview branch. |
| `BETTER_AUTH_URL` | Exact public production origin, including `https://`, with no route path. | Exact stable preview origin used for that deployment or branch. |
| `BETTER_AUTH_SECRET` | Unique randomly generated secret of at least 32 characters. | A different secret from Production. |
| `APP_TIMEZONE` | Explicit IANA timezone, such as `America/New_York`. | The same intended application timezone, unless preview testing needs another. |
| `GMAIL_USER` | Gmail sender account, if reset email is enabled. | Optional; use a test sender or omit reset email in Preview. |
| `GMAIL_APP_PASSWORD` | Gmail App Password, if reset email is enabled. | Optional; never reuse a production sender secret unnecessarily. |
| `AUTH_EMAIL_FROM` | Sender name/address matching `GMAIL_USER`. | Optional; if set, it must match `GMAIL_USER`. |

Better Auth is configured with `trustedOrigins: [BETTER_AUTH_URL]`; use the exact
origin that serves the deployment. Do not broaden this to an arbitrary origin
or wildcard. Better Auth's cookie is secure for the HTTPS production URL and
HTTP-only. No `NEON_AUTH_BASE_URL`, `NEON_AUTH_COOKIE_SECRET`, Neon Auth trusted
domain, or signed Neon webhook is part of this application.

## Apply production migrations

Review the intended branch and migration history before changing it. In
particular, this repository can have older tracker migrations that are not
recorded as applied in a particular database. Do not reset a branch containing
data to resolve migration drift.

From a trusted local shell with the **production** variables available, check
the migration state:

```bash
npx prisma migrate status
```

Apply only the committed migrations using the direct migration URL:

```bash
npm run db:migrate:deploy
```

If Vercel CLI is linked and Production variables are configured, the same
command can run with:

```bash
vercel env run -e production -- npm run db:migrate:deploy
```

Do not run `prisma migrate dev` against production, do not generate migrations
as part of `next build`, and do not place production credentials in shell
history or source control. Prisma's `prisma.config.ts` reads
`DATABASE_URL_UNPOOLED`; the runtime adapter reads `DATABASE_URL`.

After the migration succeeds, deploy through the connected Git provider or
create a Vercel deployment. Keep migrations as an explicit pre-deployment step
so a failed migration does not get hidden inside a build.

## Establish the single owner

1. Open the production URL and use the initial owner setup page only when the
   production database has no owner claim.
2. The server action validates the initial account and atomically claims the
   owner slot before creating the user. Public `sign-up/email` API requests are
   blocked; subsequent setup attempts fail closed.
3. Sign in, then confirm the dashboard loads. Do not test owner setup against
   production if an owner already exists.
4. For Preview, use a separate disposable database branch. Owner setup and
   test data on Preview must never share the production database.

This app uses self-hosted Better Auth tables in the application schema. Do not
enable or migrate Neon Managed Auth tables for this app.

## Smoke-test a deployment

On a disposable Preview branch, verify:

1. The sign-in page loads and an anonymous request to the dashboard redirects
   to sign-in.
2. Initial owner setup succeeds once; a later public signup is rejected.
3. Sign-in and logout work.
4. Creating an activity requires an explicit starting total; test `0` and a
   prior total such as `9.5` or `9:30`.
5. Start, switch, and stop a timer. Reload while running and confirm the timer
   persists; after stop, confirm the total and streak calendar update.
6. Save and edit a daily check-in, then confirm the recent history reflects it.
7. Confirm month navigation, deployment logs, and migration status.

For a production smoke test, use an already established owner and avoid
creating disposable activities or logs in the production account. If a test
requires writes, do it on Preview instead.

## Troubleshooting

- **Prisma cannot connect during migration:** verify `DATABASE_URL_UNPOOLED`
  points to the direct URL for the intended branch.
- **Runtime connection errors or connection pressure:** verify
  `DATABASE_URL` is pooled (`-pooler`) and that the Neon compute is available.
- **Sign-in or origin errors:** make `BETTER_AUTH_URL` exactly match the
  deployment origin, including scheme and host.
- **Password reset fails:** verify Gmail App Password configuration and
  outbound SMTP access. This does not affect ordinary sign-in.
- **Migration drift:** inspect `npx prisma migrate status`, the branch's
  migration history, and existing tables before deciding how to reconcile it.
  Never use a reset command against a branch with data you need.
