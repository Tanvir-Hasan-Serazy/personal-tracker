import { Suspense } from "react";
import { connection } from "next/server";

import { TrackerDashboard } from "@/components/tracker/TrackerDashboard";
import { requireSession } from "@/lib/auth/session";
import { getTrackerSnapshot } from "@/lib/tracking/dashboard";

async function ProtectedHome() {
  await connection();
  await requireSession();

  const snapshot = await getTrackerSnapshot();

  return <TrackerDashboard {...snapshot} />;
}

export default function Home() {
  return (
    <Suspense
      fallback={
        <main className="flex flex-1 items-center justify-center text-muted-foreground">
          Loading your private tracker…
        </main>
      }
    >
      <ProtectedHome />
    </Suspense>
  );
}
