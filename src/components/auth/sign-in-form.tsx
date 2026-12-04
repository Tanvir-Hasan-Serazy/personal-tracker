"use client";

import Link from "next/link";
import { useActionState, useEffect, useState } from "react";
import { Eye, EyeOff, LoaderCircle, LogIn } from "lucide-react";
import { toast } from "sonner";

import { signInWithEmail } from "@/app/auth/sign-in/action";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function SignInForm({
  setupAvailable,
}: {
  setupAvailable: boolean;
}) {
  const [state, formAction, isPending] = useActionState(signInWithEmail, null);
  const [showPassword, setShowPassword] = useState(false);

  useEffect(() => {
    if (state?.error) {
      toast.error("Sign-in failed", {
        description: "We couldn’t sign you in. Check your details and try again.",
      });
    }
  }, [state]);

  return (
    <form action={formAction} className="flex flex-col gap-5">
      {state?.error && (
        <Alert variant="destructive" role="alert">
          <AlertTitle>Unable to sign in</AlertTitle>
          <AlertDescription>
            We couldn’t sign you in. Check your details and try again.
          </AlertDescription>
        </Alert>
      )}

      <div className="space-y-2">
        <label
          htmlFor="email"
          className="text-sm font-medium text-[#d9dcd2]"
        >
          Email address
        </label>
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="username"
          inputMode="email"
          placeholder="you@example.com"
          required
          className="h-12 rounded-xl border-white/[0.11] bg-[#10130f] px-4 text-[#f2f3eb] placeholder:text-[#656b60] focus-visible:border-[#cbd980] focus-visible:ring-[#cbd980]/25"
        />
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between gap-3">
          <label
            htmlFor="password"
            className="text-sm font-medium text-[#d9dcd2]"
          >
            Password
          </label>
          <Link
            href="/auth/forgot-password"
            className="rounded-sm text-xs text-[#bac779] underline-offset-4 hover:text-[#e0e99f] hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#d6e78b]"
          >
            Forgot password?
          </Link>
        </div>
        <div className="relative">
          <Input
            id="password"
            name="password"
            type={showPassword ? "text" : "password"}
            autoComplete="current-password"
            placeholder="Enter your password"
            required
            className="h-12 rounded-xl border-white/[0.11] bg-[#10130f] px-4 pr-12 text-[#f2f3eb] placeholder:text-[#656b60] focus-visible:border-[#cbd980] focus-visible:ring-[#cbd980]/25"
          />
          <button
            type="button"
            aria-label={showPassword ? "Hide password" : "Show password"}
            aria-pressed={showPassword}
            onClick={() => setShowPassword((shown) => !shown)}
            className="absolute inset-y-0 right-0 flex w-12 items-center justify-center rounded-r-xl text-[#858b7f] transition-colors hover:text-[#f2f3eb] focus-visible:outline-2 focus-visible:outline-offset-[-4px] focus-visible:outline-[#d6e78b]"
          >
            {showPassword ? (
              <EyeOff aria-hidden="true" size={17} />
            ) : (
              <Eye aria-hidden="true" size={17} />
            )}
          </button>
        </div>
      </div>

      <Button
        type="submit"
        disabled={isPending}
        className="mt-2 h-12 w-full rounded-xl bg-[#d6e78b] text-sm font-semibold text-[#20251a] shadow-[0_8px_22px_rgba(194,215,113,0.12)] hover:bg-[#e2ef9c] focus-visible:ring-[#d6e78b]/40"
      >
        {isPending ? (
          <>
            <LoaderCircle aria-hidden="true" className="animate-spin" />
            Signing in…
          </>
        ) : (
          <>
            Sign in
            <LogIn aria-hidden="true" data-icon="inline-end" />
          </>
        )}
      </Button>
      {setupAvailable && (
        <p className="text-center text-sm text-[#969c90]">
          Setting up your tracker?{" "}
          <Link
            href="/auth/sign-up"
            className="rounded-sm font-medium text-[#cbd980] underline-offset-4 hover:text-[#e0e99f] hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#d6e78b]"
          >
            Create the owner account
          </Link>
        </p>
      )}
    </form>
  );
}
