import "server-only";

import { listActivities } from "@/lib/tracking/activities";
import {
  getDailyLogByDate,
  listDailyLogsByDateKeys,
  type DailyLogEntry,
} from "@/lib/tracking/daily-logs";
import {
  dateKeyFromUtcDate,
  getAppTimeZone,
  getDateKey,
  getMonthKey,
  getRecentDateKeys,
  isDateKey,
  isFutureDateKey,
} from "@/lib/tracking/dates";
import { calculateStreaks } from "@/lib/tracking/streaks";
import { getActivityColor, type TrackedActivity } from "@/lib/tracking/types";

export type RecentDailyLogItem = {
  dateKey: string;
  entry: DailyLogEntry | null;
};

export type TrackerSnapshot = {
  trackedActivities: TrackedActivity[];
  serverNow: string;
  todayKey: string;
  currentMonthKey: string;
  timeZone: string;
  selectedDateKey: string;
  selectedDateError: string;
  selectedDailyLog: DailyLogEntry | null;
  recentDailyLogs: RecentDailyLogItem[];
};

function resolveSelectedDate(
  dateParam: string | undefined,
  todayKey: string,
): { selectedDateKey: string; selectedDateError: string } {
  const trimmed = dateParam?.trim();
  if (!trimmed) {
    return { selectedDateKey: todayKey, selectedDateError: "" };
  }
  if (!isDateKey(trimmed)) {
    return {
      selectedDateKey: todayKey,
      selectedDateError: "Enter a valid calendar date.",
    };
  }
  if (isFutureDateKey(trimmed, todayKey)) {
    return {
      selectedDateKey: todayKey,
      selectedDateError: "Future dates cannot be logged.",
    };
  }
  return { selectedDateKey: trimmed, selectedDateError: "" };
}

export async function getTrackerSnapshot(
  selectedDateParam?: string,
): Promise<TrackerSnapshot> {
  const now = new Date();
  const timeZone = getAppTimeZone();
  const serverNow = now.toISOString();
  const todayKey = getDateKey(now, timeZone);
  const recentDateKeys = getRecentDateKeys(todayKey, 7);
  const { selectedDateKey, selectedDateError } = resolveSelectedDate(
    selectedDateParam,
    todayKey,
  );

  const [activities, selectedDailyLog, recentEntries] = await Promise.all([
    listActivities(),
    getDailyLogByDate(selectedDateKey),
    listDailyLogsByDateKeys(recentDateKeys),
  ]);

  const entryByDateKey = new Map(
    recentEntries.map((entry) => [entry.dateKey, entry]),
  );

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
        // Calendar history is fetched on demand, one visible month at a time.
        days: [],
        currentStreak: streaks.current,
        longestStreak: streaks.longest,
        color: getActivityColor(index),
      };
    }),
    serverNow,
    todayKey,
    currentMonthKey: getMonthKey(todayKey),
    timeZone,
    selectedDateKey,
    selectedDateError,
    selectedDailyLog,
    recentDailyLogs: recentDateKeys.map((dateKey) => ({
      dateKey,
      entry: entryByDateKey.get(dateKey) ?? null,
    })),
  };
}
