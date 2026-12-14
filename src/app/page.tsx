import { Suspense } from "react";
import { connection } from "next/server";

import { TrackerDashboard } from "@/components/tracker/tracker-dashboard";
import { requireSession } from "@/lib/auth/session";

async function ProtectedHome() {
  await connection();
  await requireSession();

  return <TrackerDashboard />;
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
