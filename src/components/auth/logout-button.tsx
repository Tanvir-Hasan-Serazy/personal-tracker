"use client";

import { useActionState, useEffect } from "react";
import { LoaderCircle, LogOut } from "lucide-react";
import { toast } from "sonner";

import { signOut } from "@/app/auth/sign-out/action";
import { Button } from "@/components/ui/button";

export function LogoutButton({
  className,
  label = "Sign out",
}: {
  className?: string;
  label?: string;
}) {
  const [state, formAction, isPending] = useActionState(signOut, null);

  useEffect(() => {
    if (state?.error) {
      toast.error("Sign-out failed", { description: state.error });
    }
  }, [state]);

  return (
    <form action={formAction}>
      <Button
        type="submit"
        variant="ghost"
        disabled={isPending}
        className={className}
      >
        {isPending ? (
          <LoaderCircle aria-hidden="true" className="animate-spin" />
        ) : (
          <LogOut aria-hidden="true" />
        )}
        {isPending ? "Signing out…" : label}
      </Button>
    </form>
  );
}
