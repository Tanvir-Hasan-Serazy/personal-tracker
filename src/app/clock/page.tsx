import { Suspense } from "react";
import { connection } from "next/server";

import { TrackerClock } from "@/components/tracker/TrackerClock";
import { requireSession } from "@/lib/auth/session";
import { getTrackerSnapshot } from "@/lib/tracking/dashboard";

async function ProtectedClock() {
  await connection();
  await requireSession();

  const snapshot = await getTrackerSnapshot();

  return (
    <TrackerClock
      trackedActivities={snapshot.trackedActivities}
      serverNow={snapshot.serverNow}
      todayKey={snapshot.todayKey}
      timeZone={snapshot.timeZone}
    />
  );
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
