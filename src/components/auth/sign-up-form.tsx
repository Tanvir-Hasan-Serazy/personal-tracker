"use client";

import { useActionState, useEffect, useState } from "react";
import { Eye, EyeOff, LoaderCircle, UserRoundPlus } from "lucide-react";
import { toast } from "sonner";

import { signUpWithEmail } from "@/app/auth/sign-up/action";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function SignUpForm() {
  const [state, formAction, isPending] = useActionState(signUpWithEmail, null);
  const [showPassword, setShowPassword] = useState(false);

  useEffect(() => {
    if (state?.error) {
      toast.error("Setup didn’t complete", {
        description:
          "The owner account could not be created. Check your details or try again.",
      });
    }
  }, [state]);

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <div className="space-y-2">
        <label htmlFor="name" className="text-sm font-medium text-foreground">
          Name
        </label>
        <Input
          id="name"
          name="name"
          type="text"
          autoComplete="name"
          maxLength={80}
          placeholder="Your name"
          required
          className="h-12 rounded-lg border-border bg-background px-4 text-foreground placeholder:text-muted-foreground focus-visible:border-primary focus-visible:ring-primary/25"
        />
      </div>

      <div className="space-y-2">
        <label htmlFor="email" className="text-sm font-medium text-foreground">
          Email address
        </label>
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          inputMode="email"
          placeholder="you@example.com"
          required
          className="h-12 rounded-lg border-border bg-background px-4 text-foreground placeholder:text-muted-foreground focus-visible:border-primary focus-visible:ring-primary/25"
        />
      </div>

      <div className="space-y-2">
        <label
          htmlFor="password"
          className="text-sm font-medium text-foreground"
        >
          Password
        </label>
        <div className="relative">
          <Input
            id="password"
            name="password"
            type={showPassword ? "text" : "password"}
            autoComplete="new-password"
            minLength={8}
            placeholder="At least 8 characters"
            required
            className="h-12 rounded-lg border-border bg-background px-4 pr-12 text-foreground placeholder:text-muted-foreground focus-visible:border-primary focus-visible:ring-primary/25"
          />
          <button
            type="button"
            aria-label={showPassword ? "Hide password" : "Show password"}
            aria-pressed={showPassword}
            onClick={() => setShowPassword((shown) => !shown)}
            className="absolute inset-y-0 right-0 flex w-12 items-center justify-center rounded-r-lg text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-ring"
          >
            {showPassword ? (
              <EyeOff aria-hidden="true" size={17} />
            ) : (
              <Eye aria-hidden="true" size={17} />
            )}
          </button>
        </div>

        {state?.error && (
          <Alert
            variant="destructive"
            className="mt-4 border-destructive/25 bg-destructive/10 text-destructive"
          >
            <AlertTitle>Setup couldn’t be completed</AlertTitle>
            <AlertDescription className="text-destructive/80">
              The owner account could not be created. Check your details or try
              again.
            </AlertDescription>
          </Alert>
        )}
      </div>

      <Button
        type="submit"
        disabled={isPending}
        className="mt-2 h-12 w-full rounded-lg bg-primary text-sm font-semibold text-primary-foreground shadow-[0_8px_22px_rgba(215,153,33,0.14)] hover:bg-primary/90 focus-visible:ring-primary/40"
      >
        {isPending ? (
          <>
            <LoaderCircle aria-hidden="true" className="animate-spin" />
            Creating account…
          </>
        ) : (
          <>
            Create owner account
            <UserRoundPlus aria-hidden="true" data-icon="inline-end" />
          </>
        )}
      </Button>
    </form>
  );
}
