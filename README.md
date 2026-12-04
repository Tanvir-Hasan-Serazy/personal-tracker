# Personal Tracker

## Controlled first-owner setup

Configure Neon Managed Better Auth to send the signed `user.before_create`
webhook to `/api/webhooks/neon-auth`. The app verifies the webhook signature
against the Neon Auth JWKS and atomically inserts the singleton `OWNER` row in
`OwnerSetupClaim`. Only the request that inserts that row is allowed to create
the initial account; later signup attempts are rejected.

The claim is taken before Neon finishes creating the user. If the first signup
fails after the claim is committed, setup remains closed. To recover, an
operator must first verify in Neon Auth that no intended owner account was
created, then delete the `OWNER` row from the application's `OwnerSetupClaim`
table using an authenticated administrative database connection. Retry setup
once, and confirm the row and owner account exist. Never clear the claim while
an owner account exists.

Run the automated owner-setup checks with `npm test`. Live verification of the
Neon signature and account-creation lifecycle must be done against a disposable
Neon development branch configured with the webhook URL; do not test recovery
against production.

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
