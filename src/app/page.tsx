import { Suspense } from "react";
import { connection } from "next/server";

import { TrackerDashboard } from "@/components/tracker/TrackerDashboard";
import { requireSession } from "@/lib/auth/session";
import { listActivities } from "@/lib/tracking/activities";
import {
  dateKeyFromUtcDate,
  getAppTimeZone,
  getDateKey,
  getMonthKey,
} from "@/lib/tracking/dates";
import { calculateStreaks } from "@/lib/tracking/streaks";
import { getActivityColor } from "@/lib/tracking/types";

async function ProtectedHome() {
  await connection();
  await requireSession();

  const activities = await listActivities();
  const now = new Date();
  const timeZone = getAppTimeZone();
  const serverNow = now.toISOString();
  const todayKey = getDateKey(now, timeZone);

  return (
    <TrackerDashboard
      trackedActivities={activities.map((activity, index) => {
        const days = activity.days
          .filter((day) => day.trackedSeconds > 0)
          .map((day) => ({
            dateKey: dateKeyFromUtcDate(day.day),
            trackedSeconds: day.trackedSeconds,
          }));
        const streaks = calculateStreaks(
          days.map((day) => day.dateKey),
          todayKey,
        );

        return {
          id: activity.id,
          name: activity.name,
          totalSeconds: activity.totalSeconds,
          targetSeconds: activity.targetSeconds,
          timerStartedAt: activity.timerStartedAt?.toISOString() ?? null,
          days,
          currentStreak: streaks.current,
          longestStreak: streaks.longest,
          color: getActivityColor(index),
        };
      })}
      serverNow={serverNow}
      todayKey={todayKey}
      currentMonthKey={getMonthKey(todayKey)}
      timeZone={timeZone}
    />
  );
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
