"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";

import { authClient } from "@/lib/auth/client";

export default function ForgotPasswordPage() {
  const [pending, setPending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);

    const formData = new FormData(event.currentTarget);
    const email = String(formData.get("email") ?? "").trim();

    try {
      const { error: requestError } = await authClient.requestPasswordReset({
        email,
        redirectTo: `${window.location.origin}/auth/reset-password`,
      });

      if (requestError) {
        setError("We couldn’t send the reset link. Please try again.");
        return;
      }

      setSent(true);
    } catch {
      setError("We couldn’t send the reset link. Please try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-gray-900 px-5 py-12 text-white">
      <section className="w-full max-w-sm">
        <p className="mb-3 text-sm text-gray-400">Personal tracker</p>
        <h1 className="text-3xl font-semibold tracking-tight">
          Reset your password
        </h1>

        {sent ? (
          <p className="mt-5 text-sm leading-6 text-gray-300" role="status">
            If an account matches that email, a reset link is on its way. The
            link expires after one hour.
          </p>
        ) : (
          <>
            <p className="mt-3 text-sm leading-6 text-gray-300">
              Enter your account email and we’ll send you a link to choose a
              new password.
            </p>
            <form onSubmit={handleSubmit} className="mt-8 flex flex-col gap-5">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="email" className="text-sm font-medium">
                  Email address
                </label>
                <input
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  className="rounded-md bg-white/5 px-3 py-2 text-white outline-1 outline-white/15 placeholder:text-gray-500 focus:outline-indigo-400"
                />
              </div>

              {error && (
                <p className="text-sm text-red-300" role="alert">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={pending}
                className="rounded-md bg-indigo-500 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-300 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {pending ? "Sending link…" : "Send reset link"}
              </button>
            </form>
          </>
        )}

        <Link
          href="/auth/sign-in"
          className="mt-6 inline-block text-sm text-gray-300 underline underline-offset-4 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-indigo-300"
        >
          Back to sign in
        </Link>
      </section>
    </main>
  );
}
