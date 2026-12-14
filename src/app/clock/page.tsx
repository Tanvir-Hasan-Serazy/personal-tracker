import { Suspense } from "react";
import { connection } from "next/server";

import { TrackerClock } from "@/components/tracker/tracker-clock";
import { requireSession } from "@/lib/auth/session";

async function ProtectedClock() {
  await connection();
  await requireSession();

  return <TrackerClock />;
}

export default function ClockPage() {
  return (
    <Suspense
      fallback={
        <main className="flex flex-1 items-center justify-center text-muted-foreground">
          Loading your clock…
        </main>
      }
    >
      <ProtectedClock />
    </Suspense>
  );
}
