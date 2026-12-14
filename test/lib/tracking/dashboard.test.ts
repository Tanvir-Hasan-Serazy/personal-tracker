import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { listActivities } = vi.hoisted(() => ({
  listActivities: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/tracking/activities", () => ({
  listActivities,
}));

import { getTrackerSnapshot } from "@/lib/tracking/dashboard";

describe("getTrackerSnapshot", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-14T13:30:00.000Z"));
    vi.stubEnv("APP_TIMEZONE", "UTC");
    listActivities.mockReset();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
  });

  it("maps persisted timer start times, server timestamp, and streaks", async () => {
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

    const snapshot = await getTrackerSnapshot();

    expect(snapshot.serverNow).toBe("2026-12-14T13:30:00.000Z");
    expect(snapshot.todayKey).toBe("2026-12-14");
    expect(snapshot.currentMonthKey).toBe("2026-12");
    expect(snapshot.timeZone).toBe("UTC");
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
});
