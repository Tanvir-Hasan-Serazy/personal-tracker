import "server-only";

import { listActivities } from "@/lib/tracking/activities";
import {
  dateKeyFromUtcDate,
  getAppTimeZone,
  getDateKey,
  getMonthKey,
} from "@/lib/tracking/dates";
import { calculateStreaks } from "@/lib/tracking/streaks";
import { getActivityColor, type TrackedActivity } from "@/lib/tracking/types";

export type TrackerSnapshot = {
  trackedActivities: TrackedActivity[];
  serverNow: string;
  todayKey: string;
  currentMonthKey: string;
  timeZone: string;
};

export async function getTrackerSnapshot(): Promise<TrackerSnapshot> {
  const activities = await listActivities();
  const now = new Date();
  const timeZone = getAppTimeZone();
  const serverNow = now.toISOString();
  const todayKey = getDateKey(now, timeZone);

  return {
    trackedActivities: activities.map((activity, index) => {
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
    }),
    serverNow,
    todayKey,
    currentMonthKey: getMonthKey(todayKey),
    timeZone,
  };
}
