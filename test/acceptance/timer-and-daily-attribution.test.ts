import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

type StoredActivity = {
  id: string;
  name: string;
  totalSeconds: number;
  targetSeconds: number | null;
  timerStartedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

type StoredActivityDay = {
  activityId: string;
  day: Date;
  trackedSeconds: number;
  createdAt: Date;
  updatedAt: Date;
};

const state = vi.hoisted(() => ({
  activities: [] as StoredActivity[],
  activityDays: [] as StoredActivityDay[],
  dbNow: new Date("2026-12-14T12:00:00.000Z"),
  nextId: 1,
}));

function buildTx(
  activities: StoredActivity[],
  activityDays: StoredActivityDay[],
) {
  return {
    activity: {
      findMany: async () =>
        [...activities]
          .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
          .map((activity) => ({
            ...activity,
            days: activityDays
              .filter((day) => day.activityId === activity.id)
              .sort((a, b) => a.day.getTime() - b.day.getTime())
              .map((day) => ({
                day: day.day,
                trackedSeconds: day.trackedSeconds,
              })),
          })),
      findFirst: async (args: {
        where?: {
          name?: { equals: string; mode?: string };
          NOT?: { id: string };
          timerStartedAt?: { not: null };
        };
      }) => {
        const found = activities.find((activity) => {
          if (args.where?.NOT?.id && activity.id === args.where.NOT.id) {
            return false;
          }
          if (args.where?.name) {
            const target = args.where.name.equals;
            const matches =
              args.where.name.mode === "insensitive"
                ? activity.name.toLowerCase() === target.toLowerCase()
                : activity.name === target;
            if (!matches) return false;
          }
          if (args.where?.timerStartedAt?.not === null) {
            if (activity.timerStartedAt === null) return false;
          }
          return true;
        });
        return found ? { ...found } : null;
      },
      findUnique: async (args: { where: { id: string } }) => {
        const found = activities.find((a) => a.id === args.where.id);
        return found ? { ...found } : null;
      },
      create: async (args: {
        data: {
          name: string;
          totalSeconds: number;
          targetSeconds: number | null;
        };
      }) => {
        if (activities.some((a) => a.name === args.data.name)) {
          throw { code: "P2002" };
        }
        const id = `00000000-0000-4000-8000-${String(state.nextId++).padStart(12, "0")}`;
        const record: StoredActivity = {
          id,
          name: args.data.name,
          totalSeconds: args.data.totalSeconds,
          targetSeconds: args.data.targetSeconds,
          timerStartedAt: null,
          createdAt: new Date(state.dbNow.getTime() + state.nextId),
          updatedAt: new Date(state.dbNow.getTime()),
        };
        activities.push(record);
        return { ...record };
      },
      update: async (args: {
        where: { id: string };
        data: {
          name: string;
          totalSeconds: number;
          targetSeconds: number | null;
        };
      }) => {
        const index = activities.findIndex((a) => a.id === args.where.id);
        if (index === -1) throw { code: "P2025" };
        if (
          activities.some(
            (a) => a.id !== args.where.id && a.name === args.data.name,
          )
        ) {
          throw { code: "P2002" };
        }
        activities[index] = {
          ...activities[index],
          name: args.data.name,
          totalSeconds: args.data.totalSeconds,
          targetSeconds: args.data.targetSeconds,
          updatedAt: new Date(state.dbNow.getTime()),
        };
        return { ...activities[index] };
      },
      updateMany: async (args: {
        where: { id: string; timerStartedAt?: Date | null };
        data: {
          totalSeconds?: { increment: number };
          timerStartedAt?: Date | null;
        };
      }) => {
        let count = 0;
        for (let i = 0; i < activities.length; i += 1) {
          const item = activities[i];
          if (item.id !== args.where.id) continue;
          if ("timerStartedAt" in args.where) {
            const expected = args.where.timerStartedAt;
            const matches =
              expected === null
                ? item.timerStartedAt === null
                : item.timerStartedAt?.getTime() === expected?.getTime();
            if (!matches) continue;
          }
          activities[i] = {
            ...item,
            totalSeconds:
              item.totalSeconds + (args.data.totalSeconds?.increment ?? 0),
            timerStartedAt:
              "timerStartedAt" in args.data
                ? (args.data.timerStartedAt ?? null)
                : item.timerStartedAt,
            updatedAt: new Date(state.dbNow.getTime()),
          };
          count += 1;
        }
        return { count };
      },
      delete: async (args: { where: { id: string } }) => {
        const index = activities.findIndex((a) => a.id === args.where.id);
        if (index === -1) throw { code: "P2025" };
        const [removed] = activities.splice(index, 1);
        // Simulate ON DELETE CASCADE on ActivityDay -> Activity
        for (let i = activityDays.length - 1; i >= 0; i -= 1) {
          if (activityDays[i].activityId === removed.id) {
            activityDays.splice(i, 1);
          }
        }
        return { ...removed };
      },
    },
    activityDay: {
      upsert: async (args: {
        where: { activityId_day: { activityId: string; day: Date } };
        create: { activityId: string; day: Date; trackedSeconds: number };
        update: { trackedSeconds: { increment: number } };
      }) => {
        const existing = activityDays.find(
          (row) =>
            row.activityId === args.where.activityId_day.activityId &&
            row.day.getTime() === args.where.activityId_day.day.getTime(),
        );
        if (existing) {
          existing.trackedSeconds += args.update.trackedSeconds.increment;
          existing.updatedAt = new Date(state.dbNow.getTime());
          return { ...existing };
        }
        const created: StoredActivityDay = {
          activityId: args.create.activityId,
          day: new Date(args.create.day.getTime()),
          trackedSeconds: args.create.trackedSeconds,
          createdAt: new Date(state.dbNow.getTime()),
          updatedAt: new Date(state.dbNow.getTime()),
        };
        activityDays.push(created);
        return { ...created };
      },
    },
    $queryRaw: async () => [{ now: new Date(state.dbNow.getTime()) }],
    dailyLog: {
      findUnique: async () => null,
      findMany: async () => [],
      upsert: async () => null,
    },
  };
}

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/auth/session", () => ({
  requireSession: vi.fn().mockResolvedValue({ user: { id: "owner" } }),
}));
vi.mock("@/lib/prisma", () => ({
  prisma: {
    ...buildTx(state.activities, state.activityDays),
    $transaction: async <T>(
      callback: (tx: ReturnType<typeof buildTx>) => Promise<T>,
    ): Promise<T> => {
      const clonedActivities = state.activities.map((a) => ({
        ...a,
        timerStartedAt: a.timerStartedAt ? new Date(a.timerStartedAt) : null,
        createdAt: new Date(a.createdAt),
        updatedAt: new Date(a.updatedAt),
      }));
      const clonedDays = state.activityDays.map((d) => ({
        ...d,
        day: new Date(d.day),
        createdAt: new Date(d.createdAt),
        updatedAt: new Date(d.updatedAt),
      }));
      const result = await callback(buildTx(clonedActivities, clonedDays));
      state.activities.splice(0, state.activities.length, ...clonedActivities);
      state.activityDays.splice(0, state.activityDays.length, ...clonedDays);
      return result;
    },
  },
}));

import {
  createActivityAction,
  deleteActivityAction,
  startTimerAction,
  stopTimerAction,
  switchTimerAction,
  updateActivityAction,
} from "@/app/actions/tracking";
import { Timer } from "@/components/landing/TimerClock";
import { ActivityCard } from "@/components/tracker/ActivityCard";
import { getTrackerSnapshot } from "@/lib/tracking/dashboard";
import { formatSecondsAsDuration } from "@/lib/tracking/duration";

function formData(fields: Record<string, string>): FormData {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) {
    data.set(key, value);
  }
  return data;
}

function assertSingleRunningInvariant() {
  const running = state.activities.filter((a) => a.timerStartedAt !== null);
  expect(running.length).toBeLessThanOrEqual(1);
}

describe("timer and daily-attribution acceptance scenarios", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubEnv("APP_TIMEZONE", "UTC");
    state.activities.length = 0;
    state.activityDays.length = 0;
    state.nextId = 1;
    state.dbNow = new Date("2026-12-14T10:00:00.000Z");
    vi.setSystemTime(state.dbNow);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
  });

  it("executes all activity, timer, reload, edit, delete, cross-midnight, and same-day aggregation scenarios", async () => {
    // 1. Create activities with 0, 9.5, and 9:30 starting totals (no ActivityDay rows created)
    expect(
      await createActivityAction(
        formData({ name: "Writing", startingTotal: "0", target: "10" }),
      ),
    ).toEqual({ success: true });
    expect(
      await createActivityAction(
        formData({ name: "Reading", startingTotal: "9.5", target: "12" }),
      ),
    ).toEqual({ success: true });
    expect(
      await createActivityAction(
        formData({ name: "Practice", startingTotal: "9:30" }),
      ),
    ).toEqual({ success: true });

    expect(state.activities.map((a) => a.totalSeconds)).toEqual([
      0, 34_200, 34_200,
    ]);
    expect(state.activities.map((a) => formatSecondsAsDuration(a.totalSeconds))).toEqual([
      "0h",
      "9h 30m",
      "9h 30m",
    ]);
    expect(state.activityDays).toEqual([]);
    assertSingleRunningInvariant();

    // 2. Reject missing starting total without mutating activities
    const missingTotalResult = await createActivityAction(
      formData({ name: "Sketching", startingTotal: "" }),
    );
    expect(missingTotalResult).toMatchObject({
      error: "Check the activity details and try again.",
      fieldErrors: { startingTotal: expect.any(Array) },
    });
    expect(state.activities).toHaveLength(3);
    assertSingleRunningInvariant();

    const writing = state.activities[0];
    const reading = state.activities[1];

    // 3. Start Writing timer (no ActivityDay rows on start)
    expect(
      await startTimerAction(formData({ id: writing.id })),
    ).toEqual({ success: true });
    expect(state.activities[0].timerStartedAt?.toISOString()).toBe(
      "2026-12-14T10:00:00.000Z",
    );
    expect(state.activityDays).toEqual([]);
    assertSingleRunningInvariant();

    // 4. Reload while running (after 10 minutes) preserves timer and does not mark today
    state.dbNow = new Date("2026-12-14T10:10:00.000Z");
    vi.setSystemTime(state.dbNow);
    const reloaded = await getTrackerSnapshot();
    const runningOnReload = reloaded.trackedActivities.find(
      (a) => a.id === writing.id,
    );
    expect(runningOnReload?.timerStartedAt).toBe("2026-12-14T10:00:00.000Z");
    expect(runningOnReload?.days).toEqual([]);
    const timerHtml = renderToStaticMarkup(
      React.createElement(Timer, {
        activity: runningOnReload ?? null,
        serverNow: reloaded.serverNow,
        timeZone: reloaded.timeZone,
        pending: false,
        error: "",
        onStart: () => {},
        onStop: () => {},
      }),
    );
    expect(timerHtml).toContain("00:10:00");
    assertSingleRunningInvariant();

    // 5. Switch from Writing to Reading after 1 hour total (commits 3,600s to Writing & 2026-12-14)
    state.dbNow = new Date("2026-12-14T11:00:00.000Z");
    vi.setSystemTime(state.dbNow);
    expect(
      await switchTimerAction(formData({ id: reading.id })),
    ).toEqual({ success: true });
    expect(state.activities[0].totalSeconds).toBe(3_600);
    expect(state.activities[0].timerStartedAt).toBeNull();
    expect(state.activities[1].timerStartedAt?.toISOString()).toBe(
      "2026-12-14T11:00:00.000Z",
    );
    expect(state.activityDays).toEqual([
      expect.objectContaining({
        activityId: writing.id,
        day: new Date("2026-12-14T00:00:00.000Z"),
        trackedSeconds: 3_600,
      }),
    ]);
    assertSingleRunningInvariant();

    // 6. Total correction & goal completion while Reading is running preserves start time and adds no ActivityDay rows
    expect(
      await updateActivityAction(
        formData({
          id: reading.id,
          name: "Reading",
          total: "12",
          target: "12",
        }),
      ),
    ).toEqual({ success: true });
    expect(state.activities[1].totalSeconds).toBe(43_200);
    expect(state.activities[1].timerStartedAt?.toISOString()).toBe(
      "2026-12-14T11:00:00.000Z",
    );
    expect(state.activityDays).toHaveLength(1);
    assertSingleRunningInvariant();

    // 7. Stop Reading after 30 minutes (total becomes 12h 30m = 45,000s, goal complete, 1,800s logged on 2026-12-14)
    state.dbNow = new Date("2026-12-14T11:30:00.000Z");
    vi.setSystemTime(state.dbNow);
    expect(
      await stopTimerAction(formData({ id: reading.id })),
    ).toEqual({ success: true });
    expect(state.activities[1].totalSeconds).toBe(45_000);
    expect(state.activities[1].timerStartedAt).toBeNull();
    expect(state.activityDays).toHaveLength(2);
    const snapshotAfterComplete = await getTrackerSnapshot();
    const completedReading = snapshotAfterComplete.trackedActivities.find(
      (a) => a.id === reading.id,
    )!;
    expect(completedReading.days).toEqual([
      { dateKey: "2026-12-14", trackedSeconds: 1_800 },
    ]);
    expect(completedReading.currentStreak).toBe(1);
    expect(completedReading.longestStreak).toBe(1);
    const cardHtml = renderToStaticMarkup(
      React.createElement(ActivityCard, {
        activity: completedReading,
        selected: false,
        calendarOpen: false,
        pending: false,
        disabled: false,
        todayKey: snapshotAfterComplete.todayKey,
        currentMonthKey: snapshotAfterComplete.currentMonthKey,
        onSelect: () => {},
        onToggleCalendar: () => {},
        onStart: () => {},
        onStop: () => {},
        onEdit: () => {},
        onDelete: () => {},
      }),
    );
    expect(cardHtml).toContain("12h 30m of 12h");
    expect(cardHtml).toContain("Complete · 100%");
    assertSingleRunningInvariant();

    // 8. Multiple sessions aggregating on one date (second session on Writing for 30m on 2026-12-14)
    state.dbNow = new Date("2026-12-14T14:00:00.000Z");
    await startTimerAction(formData({ id: writing.id }));
    state.dbNow = new Date("2026-12-14T14:30:00.000Z");
    await stopTimerAction(formData({ id: writing.id }));
    expect(state.activities[0].totalSeconds).toBe(5_400);
    expect(
      state.activityDays.find(
        (d) =>
          d.activityId === writing.id &&
          d.day.getTime() === new Date("2026-12-14T00:00:00.000Z").getTime(),
      )?.trackedSeconds,
    ).toBe(5_400);
    assertSingleRunningInvariant();

    // 9. Cross-midnight split (Writing 23:30 on 2026-12-14 to 00:30 on 2026-12-15 -> +1,800s each day)
    state.dbNow = new Date("2026-12-14T23:30:00.000Z");
    await startTimerAction(formData({ id: writing.id }));
    state.dbNow = new Date("2026-12-15T00:30:00.000Z");
    vi.setSystemTime(state.dbNow);
    await stopTimerAction(formData({ id: writing.id }));
    expect(state.activities[0].totalSeconds).toBe(9_000);
    expect(
      state.activityDays.find(
        (d) =>
          d.activityId === writing.id &&
          d.day.getTime() === new Date("2026-12-14T00:00:00.000Z").getTime(),
      )?.trackedSeconds,
    ).toBe(7_200);
    expect(
      state.activityDays.find(
        (d) =>
          d.activityId === writing.id &&
          d.day.getTime() === new Date("2026-12-15T00:00:00.000Z").getTime(),
      )?.trackedSeconds,
    ).toBe(1_800);
    const afterMidnight = await getTrackerSnapshot();
    const writingAfterMidnight = afterMidnight.trackedActivities.find(
      (activity) => activity.id === writing.id,
    )!;
    expect(writingAfterMidnight.days).toEqual([
      { dateKey: "2026-12-14", trackedSeconds: 7_200 },
      { dateKey: "2026-12-15", trackedSeconds: 1_800 },
    ]);
    expect(writingAfterMidnight.currentStreak).toBe(2);
    expect(writingAfterMidnight.longestStreak).toBe(2);
    assertSingleRunningInvariant();

    // 10. Delete running activity discards unrecorded elapsed time, cascades ActivityDay rows, leaves 0 running
    state.dbNow = new Date("2026-12-15T01:00:00.000Z");
    await startTimerAction(formData({ id: writing.id }));
    state.dbNow = new Date("2026-12-15T01:20:00.000Z");
    expect(
      await deleteActivityAction(formData({ id: writing.id })),
    ).toEqual({ success: true });
    expect(state.activities.some((a) => a.id === writing.id)).toBe(false);
    expect(state.activityDays.some((d) => d.activityId === writing.id)).toBe(
      false,
    );
    expect(state.activities.filter((a) => a.timerStartedAt !== null)).toHaveLength(
      0,
    );
    assertSingleRunningInvariant();
  });
});
