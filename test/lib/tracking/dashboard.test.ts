import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { listActivities, getDailyLogByDate, listDailyLogsByDateKeys } =
  vi.hoisted(() => ({
    listActivities: vi.fn(),
    getDailyLogByDate: vi.fn(),
    listDailyLogsByDateKeys: vi.fn(),
  }));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/tracking/activities", () => ({
  listActivities,
}));
vi.mock("@/lib/tracking/daily-logs", () => ({
  getDailyLogByDate,
  listDailyLogsByDateKeys,
}));

import { getTrackerSnapshot } from "@/lib/tracking/dashboard";

describe("getTrackerSnapshot", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-14T13:30:00.000Z"));
    vi.stubEnv("APP_TIMEZONE", "UTC");
    listActivities.mockReset();
    getDailyLogByDate.mockReset().mockResolvedValue(null);
    listDailyLogsByDateKeys.mockReset().mockResolvedValue([]);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
  });

  it("maps persisted timer start times, server timestamp, streaks, and daily logs", async () => {
    listActivities.mockResolvedValue([
      {
        id: "activity-1",
        name: "Deep Work",
        totalSeconds: 3_600,
        targetSeconds: 36_000,
        timerStartedAt: new Date("2026-12-14T13:00:00.000Z"),
        days: [
          { day: new Date("2026-12-13T00:00:00.000Z"), trackedSeconds: 1_800 },
          { day: new Date("2026-12-14T00:00:00.000Z"), trackedSeconds: 0 },
        ],
      },
    ]);
    listDailyLogsByDateKeys.mockResolvedValue([
      { dateKey: "2026-12-14", calories: 2150, bodyParts: ["Legs", "Core"] },
    ]);
    getDailyLogByDate.mockResolvedValue({
      dateKey: "2026-12-14",
      calories: 2150,
      bodyParts: ["Legs", "Core"],
    });

    const snapshot = await getTrackerSnapshot();

    expect(snapshot.serverNow).toBe("2026-12-14T13:30:00.000Z");
    expect(snapshot.todayKey).toBe("2026-12-14");
    expect(snapshot.currentMonthKey).toBe("2026-12");
    expect(snapshot.timeZone).toBe("UTC");
    expect(snapshot.selectedDateKey).toBe("2026-12-14");
    expect(snapshot.selectedDateError).toBe("");
    expect(snapshot.selectedDailyLog).toEqual({
      dateKey: "2026-12-14",
      calories: 2150,
      bodyParts: ["Legs", "Core"],
    });
    expect(snapshot.recentDailyLogs).toHaveLength(7);
    expect(snapshot.recentDailyLogs[0]).toEqual({
      dateKey: "2026-12-14",
      entry: {
        dateKey: "2026-12-14",
        calories: 2150,
        bodyParts: ["Legs", "Core"],
      },
    });
    expect(snapshot.recentDailyLogs[1]).toEqual({
      dateKey: "2026-12-13",
      entry: null,
    });
    expect(snapshot.trackedActivities).toEqual([
      {
        id: "activity-1",
        name: "Deep Work",
        totalSeconds: 3_600,
        targetSeconds: 36_000,
        timerStartedAt: "2026-12-14T13:00:00.000Z",
        days: [{ dateKey: "2026-12-13", trackedSeconds: 1_800 }],
        currentStreak: 1,
        longestStreak: 1,
        color: "var(--chart-2)",
      },
    ]);
    expect(snapshot.trackedActivities[0].days).not.toContainEqual(
      expect.objectContaining({ dateKey: "2026-12-14" }),
    );
  });

  it("loads a valid past date and rejects future date query params", async () => {
    listActivities.mockResolvedValue([]);
    getDailyLogByDate.mockResolvedValue({
      dateKey: "2026-12-10",
      calories: 1950,
      bodyParts: ["Back"],
    });

    const pastSnapshot = await getTrackerSnapshot("2026-12-10");
    expect(pastSnapshot.selectedDateKey).toBe("2026-12-10");
    expect(pastSnapshot.selectedDateError).toBe("");
    expect(getDailyLogByDate).toHaveBeenCalledWith("2026-12-10");

    getDailyLogByDate.mockResolvedValue(null);
    const futureSnapshot = await getTrackerSnapshot("2026-12-15");
    expect(futureSnapshot.selectedDateKey).toBe("2026-12-14");
    expect(futureSnapshot.selectedDateError).toBe(
      "Future dates cannot be logged.",
    );
    expect(getDailyLogByDate).toHaveBeenCalledWith("2026-12-14");
  });

  it("keeps activity streaks separate and defaults new activities to an empty calendar", async () => {
    listActivities.mockResolvedValue([
      {
        id: "activity-1",
        name: "Writing",
        totalSeconds: 7_200,
        targetSeconds: null,
        timerStartedAt: null,
        days: [
          { day: new Date("2026-12-13T00:00:00.000Z"), trackedSeconds: 1_800 },
          { day: new Date("2026-12-14T00:00:00.000Z"), trackedSeconds: 5_400 },
        ],
      },
      {
        id: "activity-2",
        name: "Reading",
        totalSeconds: 0,
        targetSeconds: null,
        timerStartedAt: null,
        days: [],
      },
    ]);

    const snapshot = await getTrackerSnapshot();

    expect(
      snapshot.trackedActivities.map((activity) => ({
        id: activity.id,
        days: activity.days,
        currentStreak: activity.currentStreak,
        longestStreak: activity.longestStreak,
      })),
    ).toEqual([
      {
        id: "activity-1",
        days: [
          { dateKey: "2026-12-13", trackedSeconds: 1_800 },
          { dateKey: "2026-12-14", trackedSeconds: 5_400 },
        ],
        currentStreak: 2,
        longestStreak: 2,
      },
      {
        id: "activity-2",
        days: [],
        currentStreak: 0,
        longestStreak: 0,
      },
    ]);
  });
});
