import "server-only";

import Link from "next/link";
import { connection } from "next/server";

import { LogoutButton } from "@/components/auth/logout-button";
import { getSession } from "@/lib/auth/session";

export async function HeaderSession() {
  await connection();
  let session;

  try {
    session = await getSession();
  } catch {
    // The header is informational; an auth service error shouldn't block public pages.
    return <SignInLink />;
  }

  if (!session) {
    return <SignInLink />;
  }

  const user = session.user as { email?: string | null };

  return (
    <div className="flex min-w-0 items-center gap-2 sm:gap-3">
      {user.email ? (
        <span className="max-w-32 truncate text-xs text-muted-foreground sm:max-w-56 sm:text-sm">
          {user.email}
        </span>
      ) : null}
      <LogoutButton className="h-8 px-2 text-xs sm:text-sm" />
    </div>
  );
}

function SignInLink() {
  return (
    <Link
      href="/auth/sign-in"
      className="text-sm underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
    >
      Sign in
    </Link>
  );
}
