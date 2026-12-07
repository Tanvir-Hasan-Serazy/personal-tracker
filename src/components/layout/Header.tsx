import Link from "next/link";
import { Suspense } from "react";

import { HeaderSession } from "./header-session";

export function Header() {
  return (
    <header className="border-b border-border bg-background text-foreground">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-3 sm:px-8">
        <nav aria-label="Primary">
          <Link
            href="/"
            className="text-sm font-medium tracking-tight focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
          >
            Personal Tracker
          </Link>
        </nav>

        <Suspense
          fallback={<div className="h-8 w-24 shrink-0" aria-hidden="true" />}
        >
          <HeaderSession />
        </Suspense>
      </div>
    </header>
  );
}
