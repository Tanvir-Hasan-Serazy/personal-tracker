import { Suspense } from "react";
import { connection } from "next/server";

import { TrackerDashboard } from "@/components/tracker/TrackerDashboard";
import { requireSession } from "@/lib/auth/session";
import { getTrackerSnapshot } from "@/lib/tracking/dashboard";

type HomeSearchParams = Promise<{ date?: string | string[] }>;

async function ProtectedHome({
  searchParams,
}: {
  searchParams: HomeSearchParams;
}) {
  await connection();
  await requireSession();

  const resolvedSearchParams = await searchParams;
  const dateParam = Array.isArray(resolvedSearchParams.date)
    ? resolvedSearchParams.date[0]
    : resolvedSearchParams.date;
  const snapshot = await getTrackerSnapshot(dateParam);

  return <TrackerDashboard {...snapshot} />;
}

export default function Home({ searchParams }: PageProps<"/">) {
  return (
    <Suspense
      fallback={
        <main className="flex flex-1 items-center justify-center text-muted-foreground">
          Loading your tracker...
        </main>
      }
    >
      <ProtectedHome searchParams={searchParams} />
    </Suspense>
  );
}
