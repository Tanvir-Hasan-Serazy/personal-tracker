# Design

## Context

The application currently delegates authentication to Neon Auth through `@neon/auth`. It already uses Prisma with Neon Postgres for tracker data, and `better-auth` plus `@better-auth/prisma-adapter` are present in the dependency set. Owner setup currently depends on a Neon Auth `user.before_create` webhook and a singleton `OwnerSetupClaim` row.

## Goals / Non-Goals

**Goals:**
- Run the Better Auth server inside the Next.js application and use the existing Prisma/Neon Postgres connection for auth persistence.
- Support local signup without a publicly reachable callback.
- Preserve password recovery through Gmail SMTP using the owner's Google App Password.
- Keep the single-owner policy, existing email/password UX, server-side authorization, and logout.
- Prevent failed or concurrent setup attempts from permanently locking owner registration.

**Non-Goals:**
- Replacing Neon Postgres or the Prisma data layer.
- Adding OAuth or multi-user support.
- Migrating existing Neon Auth accounts. The owner reports having no account; implementation must verify the auth data state and stop for a migration decision if an account is discovered.

## Decisions

1. **Host Better Auth in the application and persist through Prisma.** Configure Better Auth with the Prisma adapter against the existing PostgreSQL datasource. This removes the hosted Neon Auth service and its callback dependency while retaining Neon as the database. Generate/add Better Auth models to the existing Prisma schema without replacing the tracker models or migration history.

2. **Keep registration behind an application-controlled owner-setup path.** Do not expose unrestricted Better Auth signup as a public path. The initial setup flow must atomically establish the sole owner and must recover cleanly when account creation fails; all later signup attempts must be rejected. Enforce the invariant in server-side code and the database, not only in UI visibility. A concurrency test must demonstrate that only one owner can be established.

3. **Use Better Auth's server API for session checks and mutations.** Resolve the request session from incoming headers/cookies in server components and actions. Continue requiring a verified owner session for tracker reads and writes. Auth lookup failures must not grant access; public login/setup views may render as anonymous, while protected operations fail closed.

4. **Replace the Neon Auth catch-all handler and client with Better Auth's Next.js integration.** Preserve the existing route shape where practical so UI calls need minimal URL changes. Replace Neon middleware with route protection compatible with Next.js 16 and validate sessions on the server at protected pages/actions.

5. **Use application-owned secrets and origins.** Replace Neon Auth URL/cookie-secret configuration with Better Auth's secret and application URL/trusted-origin settings. Keep the database URL unchanged. Document local and production environment requirements without requiring an externally reachable local development server.

6. **Send reset messages through Gmail SMTP.** Implement Better Auth's password-reset callback with SMTP via Nodemailer, configured by a server-only Gmail address and Google App Password. Require the sender address to match the authenticated Gmail account.

## Risks / Trade-offs

- [Auth schema changes can affect the shared database] → Additive Prisma migration, inspect generated SQL, and retain existing tracker tables and data.
- [A failed setup could leave partial auth or owner state] → Make owner assignment recoverable, add failure-path tests, and verify that a failed attempt does not permanently disable setup.
- [Concurrent registrations could create extra accounts] → Enforce a database-backed single-owner invariant and test concurrent setup attempts, including cleanup/rejection of losing registrations.
- [Existing Neon Auth identities are not automatically available to self-hosted Better Auth] → Confirm there are no existing identities before rollout; if any exist, stop for an explicit migration plan rather than silently losing access.
- [Auth behavior depends on cookie/origin configuration] → Test localhost and production origins separately; use secure cookies in production and HTTP-only session cookies.
- [Password recovery depends on external email delivery] → Keep reset responses generic, fail safely if Gmail SMTP is unavailable, and document App Password and account security requirements.

## Migration Plan

1. Confirm the Neon Auth project has no account that must be retained. Preserve tracker data and current database credentials.
2. Add Better Auth Prisma models and generate an additive migration; review the SQL before applying it.
3. Implement the self-hosted auth instance, Next.js handler/client, controlled setup flow, and server-side session checks.
4. Run unit/integration tests for setup failures, registration races, sign-in, session persistence, logout, and protected mutations.
5. Apply the migration, configure Better Auth secrets/origins in each environment, then remove Neon Auth-specific configuration and webhook setup.
6. Roll back by redeploying the prior code and retaining additive database tables. Do not drop Better Auth tables during rollback until the new auth deployment is confirmed unused.

## Open Questions

The plan assumes Neon Postgres remains the database, no Neon Auth account needs migration, and a Gmail account with 2-Step Verification and an App Password will be configured for password recovery.
