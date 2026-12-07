# Proposal

## Why

The current authentication flow depends on hosted Neon Auth and a callback from Neon Auth to the app's owner-claim webhook. That callback cannot reach a developer's `localhost`, making initial account setup fragile during local development. Running Better Auth inside the application will give the project direct control over authentication while retaining Neon Postgres for application and auth data.

## What Changes

- Replace the `@neon/auth` server and client integrations with self-hosted Better Auth.
- Persist Better Auth users, sessions, and related records in the existing Neon Postgres database through the Prisma adapter.
- Keep the existing email/password sign-in, single-owner registration policy, protected routes and mutations, session persistence, and logout behavior.
- Preserve password recovery using Resend for reset-email delivery.
- Replace the remote `user.before_create` owner-claim webhook with an application-controlled, concurrency-safe initial-owner setup flow.
- Remove Neon Auth-specific webhook handling and configuration once no longer used.
- Update environment configuration and database migrations for self-hosted Better Auth.

## Capabilities

### New Capabilities

- `single-user-auth`: Self-hosted email/password authentication, controlled initial-owner setup, sessions, logout, and authorization behavior.

### Modified Capabilities

None.

## Impact

- Auth implementation in `src/lib/auth/`, auth routes/actions, `proxy.ts`, and auth UI.
- Prisma schema, generated client, and database migrations for Better Auth models.
- `@neon/auth` dependency and Neon Auth environment/webhook configuration.
- Resend API key and verified sender configuration for password-reset email.
- Existing Neon Postgres remains the database; no third-party callback into a local development server is required.
