import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { BodyPart } from "@/generated/prisma/enums";

type StoredDailyLog = {
  id: string;
  logDate: Date;
  calories: number;
  bodyParts: BodyPart[];
};

const state = vi.hoisted(() => ({
  dailyLogs: [] as StoredDailyLog[],
  nextId: 1,
}));

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    ...props
  }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) =>
    React.createElement("a", { href, ...props }, children),
}));
vi.mock("@/lib/auth/session", () => ({
  requireSession: vi.fn().mockResolvedValue({ user: { id: "owner" } }),
}));
vi.mock("@/lib/prisma", () => ({
  prisma: {
    activity: {
      findMany: vi.fn().mockResolvedValue([]),
    },
    dailyLog: {
      findUnique: async (args: { where: { logDate: Date } }) => {
        const found = state.dailyLogs.find(
          (row) => row.logDate.getTime() === args.where.logDate.getTime(),
        );
        return found ? { ...found } : null;
      },
      findMany: async (args: { where: { logDate: { in: Date[] } } }) => {
        const targets = new Set(
          args.where.logDate.in.map((date) => date.getTime()),
        );
        return state.dailyLogs
          .filter((row) => targets.has(row.logDate.getTime()))
          .sort((a, b) => b.logDate.getTime() - a.logDate.getTime())
          .map((row) => ({ ...row }));
      },
      upsert: async (args: {
        where: { logDate: Date };
        create: { logDate: Date; calories: number; bodyParts: BodyPart[] };
        update: { calories: number; bodyParts: BodyPart[] };
      }) => {
        const existing = state.dailyLogs.find(
          (row) => row.logDate.getTime() === args.where.logDate.getTime(),
        );
        if (existing) {
          existing.calories = args.update.calories;
          existing.bodyParts = [...args.update.bodyParts];
          return { ...existing };
        }
        const created: StoredDailyLog = {
          id: `log-${state.nextId++}`,
          logDate: new Date(args.create.logDate.getTime()),
          calories: args.create.calories,
          bodyParts: [...args.create.bodyParts],
        };
        state.dailyLogs.push(created);
        return { ...created };
      },
    },
  },
}));

import { saveDailyLogAction } from "@/app/actions/daily-log";
import { DailyCheckIn } from "@/components/tracker/DailyCheckIn";
import { RecentCheckIns } from "@/components/tracker/RecentCheckIns";
import { getTrackerSnapshot } from "@/lib/tracking/dashboard";

function dailyLogFormData(fields: {
  date: string;
  calories: string;
  bodyParts?: string[];
}): FormData {
  const data = new FormData();
  data.set("date", fields.date);
  data.set("calories", fields.calories);
  for (const part of fields.bodyParts ?? []) {
    data.append("bodyParts", part);
  }
  return data;
}

describe("daily-log acceptance scenarios", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-14T12:00:00.000Z"));
    vi.stubEnv("APP_TIMEZONE", "UTC");
    state.dailyLogs.length = 0;
    state.nextId = 1;
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
  });

  it("covers today save, same-date edit, past-date load, multiple body parts, duplicate prevention, future-date rejection, and reverse chronological history", async () => {
    // 1. Today save with multiple body parts and duplicate selection collapsed
    expect(
      await saveDailyLogAction(
        dailyLogFormData({
          date: "2026-12-14",
          calories: "2,150",
          bodyParts: ["Legs", "Back", "Legs", "Core"],
        }),
      ),
    ).toEqual({ success: true });
    expect(state.dailyLogs).toHaveLength(1);
    expect(state.dailyLogs[0].calories).toBe(2150);
    expect(state.dailyLogs[0].bodyParts).toEqual([
      BodyPart.LEGS,
      BodyPart.BACK,
      BodyPart.CORE,
    ]);

    // 2. Same-date edit updates existing row without creating a duplicate
    expect(
      await saveDailyLogAction(
        dailyLogFormData({
          date: "2026-12-14",
          calories: "1980",
          bodyParts: ["Glutes", "Cardio"],
        }),
      ),
    ).toEqual({ success: true });
    expect(state.dailyLogs).toHaveLength(1);
    expect(state.dailyLogs[0].calories).toBe(1980);
    expect(state.dailyLogs[0].bodyParts).toEqual([
      BodyPart.GLUTES,
      BodyPart.CARDIO,
    ]);

    // 3. Past date save with zero body parts
    expect(
      await saveDailyLogAction(
        dailyLogFormData({
          date: "2026-12-12",
          calories: "0",
        }),
      ),
    ).toEqual({ success: true });
    expect(state.dailyLogs).toHaveLength(2);

    // 4. Future-date rejection leaves stored rows unchanged
    const futureSave = await saveDailyLogAction(
      dailyLogFormData({
        date: "2026-12-15",
        calories: "2000",
        bodyParts: ["Chest"],
      }),
    );
    expect(futureSave).toMatchObject({
      error: "Check the daily check-in details and try again.",
      fieldErrors: { date: ["Future dates cannot be logged."] },
    });
    expect(state.dailyLogs).toHaveLength(2);

    // 5. Past-date load via snapshot (?date=2026-12-12) and empty missing date (?date=2026-12-11)
    const pastSnapshot = await getTrackerSnapshot("2026-12-12");
    expect(pastSnapshot.selectedDateKey).toBe("2026-12-12");
    expect(pastSnapshot.selectedDailyLog).toEqual({
      dateKey: "2026-12-12",
      calories: 0,
      bodyParts: [],
    });
    const pastFormHtml = renderToStaticMarkup(
      React.createElement(DailyCheckIn, {
        selectedDateKey: pastSnapshot.selectedDateKey,
        todayKey: pastSnapshot.todayKey,
        selectedDateError: pastSnapshot.selectedDateError,
        entry: pastSnapshot.selectedDailyLog,
      }),
    );
    expect(pastFormHtml).toContain('value="2026-12-12"');
    expect(pastFormHtml).toContain('value="0"');

    const emptySnapshot = await getTrackerSnapshot("2026-12-11");
    expect(emptySnapshot.selectedDailyLog).toBeNull();
    const emptyFormHtml = renderToStaticMarkup(
      React.createElement(DailyCheckIn, {
        selectedDateKey: emptySnapshot.selectedDateKey,
        todayKey: emptySnapshot.todayKey,
        selectedDateError: emptySnapshot.selectedDateError,
        entry: emptySnapshot.selectedDailyLog,
      }),
    );
    expect(emptyFormHtml).toContain('value="2026-12-11"');
    expect(emptyFormHtml).not.toContain('checked=""');

    // 6. Reverse chronological seven-day history matches persisted rows and marks missing days Unlogged
    expect(pastSnapshot.recentDailyLogs.map((item) => item.dateKey)).toEqual([
      "2026-12-14",
      "2026-12-13",
      "2026-12-12",
      "2026-12-11",
      "2026-12-10",
      "2026-12-09",
      "2026-12-08",
    ]);
    expect(pastSnapshot.recentDailyLogs[0].entry).toEqual({
      dateKey: "2026-12-14",
      calories: 1980,
      bodyParts: ["Glutes", "Cardio"],
    });
    expect(pastSnapshot.recentDailyLogs[1].entry).toBeNull();
    expect(pastSnapshot.recentDailyLogs[2].entry).toEqual({
      dateKey: "2026-12-12",
      calories: 0,
      bodyParts: [],
    });

    const historyHtml = renderToStaticMarkup(
      React.createElement(RecentCheckIns, {
        recentDailyLogs: pastSnapshot.recentDailyLogs,
        selectedDateKey: pastSnapshot.selectedDateKey,
        todayKey: pastSnapshot.todayKey,
      }),
    );
    expect(historyHtml).toContain("1,980 kcal");
    expect(historyHtml).toContain("Glutes, Cardio");
    expect(historyHtml).toContain("0 kcal");
    expect(historyHtml).toContain("No body parts logged");
    expect(historyHtml).toContain("Unlogged");
  });
});
