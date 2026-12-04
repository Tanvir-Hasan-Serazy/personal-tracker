import Link from "next/link";
import { Suspense } from "react";

import ResetPasswordForm from "./reset-password-form";

type ResetPasswordPageProps = {
  searchParams: Promise<{ token?: string | string[] }>;
};

export default function ResetPasswordPage({
  searchParams,
}: ResetPasswordPageProps) {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center bg-gray-900 px-5 py-12 text-white">
          <p className="text-sm text-gray-300">Loading password reset…</p>
        </main>
      }
    >
      <ResetPasswordContent searchParams={searchParams} />
    </Suspense>
  );
}

async function ResetPasswordContent({
  searchParams,
}: ResetPasswordPageProps) {
  const { token } = await searchParams;
  const resetToken = Array.isArray(token) ? token[0] : token;

  return (
    <main className="flex min-h-screen items-center justify-center bg-gray-900 px-5 py-12 text-white">
      <section className="w-full max-w-sm">
        <p className="mb-3 text-sm text-gray-400">Personal tracker</p>
        <h1 className="text-3xl font-semibold tracking-tight">
          Choose a new password
        </h1>
        <p className="mt-3 text-sm leading-6 text-gray-300">
          Reset links expire after one hour. If yours has expired, request a
          fresh link.
        </p>

        {resetToken ? (
          <ResetPasswordForm token={resetToken} />
        ) : (
          <div className="mt-6">
            <p className="text-sm text-gray-300" role="alert">
              This reset link is missing its token or is invalid.
            </p>
            <Link
              href="/auth/forgot-password"
              className="mt-4 inline-block text-sm text-white underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-indigo-300"
            >
              Request a new reset link
            </Link>
          </div>
        )}
      </section>
    </main>
  );
}
