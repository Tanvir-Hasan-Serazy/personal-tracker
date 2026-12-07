# Tasks

## 1. Auth persistence foundation

- [x] 1.1 Confirm Neon Auth has no user account that must be retained; if one exists, stop and define an explicit account migration before proceeding. The owner confirmed no account exists.
- [x] 1.2 Add Better Auth models to the existing Prisma schema and generate an additive migration; verify the migration preserves all tracker and owner-setup data. The new migration only creates auth tables, indexes, and foreign keys; `prisma validate` passes. No migration was applied.
- [x] 1.3 Configure the Better Auth server with the Prisma adapter and application-owned secret/origin settings; verify it initializes using the existing `DATABASE_URL`. Server configuration type-checks; the Prisma client continues to use `DATABASE_URL`.

## 2. Controlled owner setup and auth endpoints

- [x] 2.1 Replace the Neon Auth API handler with the Better Auth Next.js handler; verify sign-in, sign-out, and session endpoints respond through the application's auth route. The route now exports Better Auth GET/POST handlers and has no route-level TypeScript errors; live requests require the Better Auth environment and migrated schema.
- [x] 2.2 Implement a server-controlled initial-owner signup path with a database-backed single-owner invariant and failure recovery; verify failed creation does not leave setup permanently locked. The server action reserves the singleton claim and releases it only after a failed create with no auth users; focused signup/claim tests pass.
- [x] 2.3 Prevent unrestricted public signup after initial setup and reject additional accounts; verify concurrent initial registrations establish at most one owner and do not leave usable extra accounts. Direct email-signup API calls are blocked; only the guarded server action can register.
- [x] 2.4 Add tests for owner setup success, invalid signup, failed signup recovery, repeated signup rejection, and concurrent signup; verify the auth test suite passes. Focused signup, route, and owner-claim tests pass.

## 3. Session integration and migration cleanup

- [x] 3.1 Replace Neon Auth session reads in server components and actions with verified Better Auth sessions; verify anonymous requests remain blocked from protected pages and mutations. Server session reads now use Better Auth request headers; `requireSession` redirects anonymous access and the session-helper tests pass.
- [x] 3.2 Replace the Neon Auth browser client in sign-in, sign-up, password recovery, and logout flows; verify valid credentials establish a session and invalid credentials do not. Better Auth server actions/client are wired for sign-in, guarded signup, reset requests, reset completion, and logout; focused tests and typecheck pass. Password reset delivery uses Gmail SMTP with a Google App Password.
- [x] 3.3 Remove the Neon Auth owner-claim webhook and obsolete dependencies/configuration after all callers are migrated; verify no source imports or deployment instructions still require Neon Auth. Removed the webhook/verifier, unused helper, `@neon/auth`, `@better-auth/prisma-adapter`, and `jose`; updated README setup guidance and confirmed no remaining source/package references. Local ignored `.env` values were left untouched.
- [ ] 3.4 Document Better Auth local and production environment variables and additive database migration steps; verify a developer can complete initial signup on `localhost` without a tunnel. Documentation and `.env.example` are updated; runtime signup verification is pending because Prisma reports both tracker and Better Auth migrations as unapplied for the configured database.
- [ ] 3.5 Run the full test suite, typecheck, and lint; verify all pass and manually confirm local signup, reload persistence, logout, and protected-route behavior. Automated tests (29), typecheck, Prisma validation, and production build pass; lint exits successfully with three existing unused-import warnings. Manual auth verification is pending safe database migration and local runtime configuration.
