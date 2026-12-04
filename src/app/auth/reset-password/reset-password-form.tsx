"use client";

import Link from "next/link";
import { Eye, EyeOff } from "lucide-react";
import { FormEvent, useState } from "react";

import { authClient } from "@/lib/auth/client";

export default function ResetPasswordForm({ token }: { token: string }) {
  const [pending, setPending] = useState(false);
  const [complete, setComplete] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmation, setShowConfirmation] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const form = event.currentTarget;
    const formData = new FormData(form);
    const password = String(formData.get("password") ?? "");
    const confirmation = String(formData.get("confirmPassword") ?? "");

    if (password.length < 8) {
      setError("Use a password with at least 8 characters.");
      return;
    }

    if (password !== confirmation) {
      setError("Those passwords don’t match.");
      return;
    }

    setPending(true);

    try {
      const { error: resetError } = await authClient.resetPassword({
        newPassword: password,
        token,
      });

      if (resetError) {
        setError(
          "This reset link is invalid or has expired. Request a new one to continue.",
        );
        return;
      }

      setComplete(true);
      form.reset();
    } catch {
      setError(
        "This reset link is invalid or has expired. Request a new one to continue.",
      );
    } finally {
      setPending(false);
    }
  }

  if (complete) {
    return (
      <div className="mt-6">
        <p className="text-sm text-gray-300" role="status">
          Your password has been updated.
        </p>
        <Link
          href="/auth/sign-in"
          className="mt-4 inline-block rounded-md bg-indigo-500 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-300"
        >
          Sign in
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="mt-8 flex flex-col gap-5">
      <div className="flex flex-col gap-1.5">
        <label htmlFor="password" className="text-sm font-medium">
          New password
        </label>
        <div className="relative">
          <input
            id="password"
            name="password"
            type={showPassword ? "text" : "password"}
            autoComplete="new-password"
            minLength={8}
            maxLength={128}
            required
            className="w-full rounded-md bg-white/5 px-3 py-2 pr-11 text-white outline-1 outline-white/15 focus:outline-indigo-400"
          />
          <button
            type="button"
            aria-label={showPassword ? "Hide password" : "Show password"}
            aria-pressed={showPassword}
            onClick={() => setShowPassword((shown) => !shown)}
            className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-gray-300 hover:text-white focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-indigo-300"
          >
            {showPassword ? (
              <EyeOff aria-hidden="true" size={18} />
            ) : (
              <Eye aria-hidden="true" size={18} />
            )}
          </button>
        </div>
        <p className="text-xs text-gray-400">Use at least 8 characters.</p>
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="confirmPassword" className="text-sm font-medium">
          Confirm new password
        </label>
        <div className="relative">
          <input
            id="confirmPassword"
            name="confirmPassword"
            type={showConfirmation ? "text" : "password"}
            autoComplete="new-password"
            minLength={8}
            maxLength={128}
            required
            className="w-full rounded-md bg-white/5 px-3 py-2 pr-11 text-white outline-1 outline-white/15 focus:outline-indigo-400"
          />
          <button
            type="button"
            aria-label={
              showConfirmation ? "Hide confirmation password" : "Show confirmation password"
            }
            aria-pressed={showConfirmation}
            onClick={() => setShowConfirmation((shown) => !shown)}
            className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-gray-300 hover:text-white focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-indigo-300"
          >
            {showConfirmation ? (
              <EyeOff aria-hidden="true" size={18} />
            ) : (
              <Eye aria-hidden="true" size={18} />
            )}
          </button>
        </div>
      </div>

      {error && (
        <p className="text-sm text-red-300" role="alert">
          {error}{" "}
          {error.includes("expired") && (
            <Link
              href="/auth/forgot-password"
              className="underline underline-offset-2"
            >
              Request another link.
            </Link>
          )}
        </p>
      )}

      <button
        type="submit"
        disabled={pending}
        className="rounded-md bg-indigo-500 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-300 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {pending ? "Updating password…" : "Update password"}
      </button>
    </form>
  );
}
