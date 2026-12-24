import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    ...props
  }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) =>
    React.createElement("a", { href, ...props }, children),
}));

vi.mock("@/app/actions/tracking", () => ({
  createActivityAction: vi.fn(),
  updateActivityAction: vi.fn(),
  deleteActivityAction: vi.fn(),
  startTimerAction: vi.fn(),
  stopTimerAction: vi.fn(),
}));

vi.mock("@/app/actions/daily-log", () => ({
  saveDailyLogAction: vi.fn(),
}));

import { Timer } from "@/components/landing/TimerClock";
import { ActivityCard } from "@/components/tracker/ActivityCard";
import { DailyCheckIn } from "@/components/tracker/DailyCheckIn";
import { RecentCheckIns } from "@/components/tracker/RecentCheckIns";
import { TrackerClock } from "@/components/tracker/TrackerClock";
import { TrackerDashboard } from "@/components/tracker/TrackerDashboard";
import { parseDurationToSeconds } from "@/lib/tracking/duration";
import type { TrackedActivity } from "@/lib/tracking/types";

const noop = () => {};

function makeActivity(overrides: Partial<TrackedActivity> = {}): TrackedActivity {
  return {
    id: "activity-1",
    name: "Learn programming",
    totalSeconds: 0,
    targetSeconds: null,
    timerStartedAt: null,
    days: [],
    currentStreak: 0,
    longestStreak: 0,
    color: "var(--chart-2)",
    ...overrides,
  };
}

describe("ActivityCard", () => {
  it("shows per-activity streak counts and an expandable calendar", () => {
    const html = renderToStaticMarkup(
      React.createElement(ActivityCard, {
        activity: makeActivity({
          days: [{ dateKey: "2026-12-14", trackedSeconds: 3_600 }],
          currentStreak: 1,
          longestStreak: 4,
        }),
        selected: true,
        calendarOpen: true,
        pending: false,
        disabled: false,
        todayKey: "2026-12-14",
        currentMonthKey: "2026-12",
        onSelect: noop,
        onToggleCalendar: noop,
        onStart: noop,
        onStop: noop,
        onEdit: noop,
        onDelete: noop,
      }),
    );

    expect(html).toContain("Current streak: 1d");
    expect(html).toContain("Longest: 4d");
    expect(html).toContain('aria-expanded="true"');
    expect(html).toContain("Learn programming");
    expect(html).toContain("Activity calendar");
    expect(html).toContain('aria-label="Mon, Dec 14, 2026: 1h tracked"');
  });

  it("displays 0, 9.5, and 9:30 totals as 0h and 9h 30m without a target bar", () => {
    const zeroHtml = renderToStaticMarkup(
      React.createElement(ActivityCard, {
        activity: makeActivity({ totalSeconds: parseDurationToSeconds("0") }),
        selected: false,
        calendarOpen: false,
        pending: false,
        disabled: false,
        todayKey: "2026-12-14",
        currentMonthKey: "2026-12",
        onSelect: noop,
        onToggleCalendar: noop,
        onStart: noop,
        onStop: noop,
        onEdit: noop,
        onDelete: noop,
      }),
    );

    expect(zeroHtml).toContain("0h logged");
    expect(zeroHtml).toContain("No target set");
    expect(zeroHtml).not.toContain('role="progressbar"');

    for (const input of ["9.5", "9:30"]) {
      const html = renderToStaticMarkup(
        React.createElement(ActivityCard, {
          activity: makeActivity({ totalSeconds: parseDurationToSeconds(input) }),
          selected: false,
          calendarOpen: false,
          pending: false,
          disabled: false,
          todayKey: "2026-12-14",
          currentMonthKey: "2026-12",
          onSelect: noop,
          onToggleCalendar: noop,
          onStart: noop,
          onStop: noop,
          onEdit: noop,
          onDelete: noop,
        }),
      );
      expect(html).toContain("9h 30m logged");
    }
  });

  it("displays 80% progress and remaining 100h for 400h of 500h", () => {
    const html = renderToStaticMarkup(
      React.createElement(ActivityCard, {
        activity: makeActivity({
          totalSeconds: parseDurationToSeconds("400"),
          targetSeconds: parseDurationToSeconds("500"),
        }),
        selected: false,
        calendarOpen: false,
        pending: false,
        disabled: false,
        todayKey: "2026-12-14",
        currentMonthKey: "2026-12",
        onSelect: noop,
        onToggleCalendar: noop,
        onStart: noop,
        onStop: noop,
        onEdit: noop,
        onDelete: noop,
      }),
    );

    expect(html).toContain("400h of 500h");
    expect(html).toContain("80% · 100h remaining");
    expect(html).toContain('data-slot="progress"');
    expect(html).toContain('role="progressbar"');
    expect(html).toContain('aria-valuenow="80"');
  });

  it("displays completion state while preserving full totals above target", () => {
    const html = renderToStaticMarkup(
      React.createElement(ActivityCard, {
        activity: makeActivity({
          totalSeconds: parseDurationToSeconds("550"),
          targetSeconds: parseDurationToSeconds("500"),
        }),
        selected: false,
        calendarOpen: false,
        pending: false,
        disabled: false,
        todayKey: "2026-12-14",
        currentMonthKey: "2026-12",
        onSelect: noop,
        onToggleCalendar: noop,
        onStart: noop,
        onStop: noop,
        onEdit: noop,
        onDelete: noop,
      }),
    );

    expect(html).toContain("550h of 500h");
    expect(html).toContain("Complete · 100%");
    expect(html).toContain('aria-valuenow="100"');
  });
});

describe("TrackerDashboard", () => {
  it("renders an empty state prompting activity creation when no activities exist", () => {
    const html = renderToStaticMarkup(
      React.createElement(TrackerDashboard, {
        trackedActivities: [],
        serverNow: "2026-12-14T12:00:00.000Z",
        todayKey: "2026-12-14",
        currentMonthKey: "2026-12",
        timeZone: "UTC",
        selectedDateKey: "2026-12-14",
        selectedDateError: "",
        selectedDailyLog: null,
        recentDailyLogs: [
          { dateKey: "2026-12-14", entry: null },
          { dateKey: "2026-12-13", entry: null },
          { dateKey: "2026-12-12", entry: null },
          { dateKey: "2026-12-11", entry: null },
          { dateKey: "2026-12-10", entry: null },
          { dateKey: "2026-12-09", entry: null },
          { dateKey: "2026-12-08", entry: null },
        ],
      }),
    );

    expect(html).toContain("No activities yet");
    expect(html).toContain("Add your first activity to start tracking time.");
    expect(html).toContain("Add activity");
  });
});

describe("DailyCheckIn and RecentCheckIns", () => {
  it("renders date selector, populated entry, body-part chips, and seven-day history with unlogged states", () => {
    const checkInHtml = renderToStaticMarkup(
      React.createElement(DailyCheckIn, {
        selectedDateKey: "2026-12-12",
        todayKey: "2026-12-14",
        selectedDateError: "",
        entry: {
          dateKey: "2026-12-12",
          calories: 2150,
          bodyParts: ["Legs", "Back", "Core"],
        },
      }),
    );

    expect(checkInHtml).toContain('name="date"');
    expect(checkInHtml).toContain('value="2026-12-12"');
    expect(checkInHtml).toContain(
      'aria-label="Choose check-in date, Sat, Dec 12, 2026"',
    );
    expect(checkInHtml).toContain(">Today</a>");
    expect(checkInHtml).toContain('value="2150"');
    expect(checkInHtml).toContain("Glutes");
    expect(checkInHtml).toContain("Save check-in");

    const historyHtml = renderToStaticMarkup(
      React.createElement(RecentCheckIns, {
        selectedDateKey: "2026-12-12",
        todayKey: "2026-12-14",
        recentDailyLogs: [
          {
            dateKey: "2026-12-14",
            entry: { dateKey: "2026-12-14", calories: 2200, bodyParts: [] },
          },
          { dateKey: "2026-12-13", entry: null },
          {
            dateKey: "2026-12-12",
            entry: {
              dateKey: "2026-12-12",
              calories: 2150,
              bodyParts: ["Legs", "Back", "Core"],
            },
          },
        ],
      }),
    );

    expect(historyHtml).toContain("2,200 kcal");
    expect(historyHtml).toContain("No body parts logged");
    expect(historyHtml).toContain("Unlogged");
    expect(historyHtml).toContain('href="/?date=2026-12-12"');
    expect(historyHtml).toContain('aria-current="date"');
    expect(historyHtml.indexOf("2026-12-14")).toBeLessThan(
      historyHtml.indexOf("2026-12-12"),
    );
  });
});

describe("Timer", () => {
  it("derives elapsed HH:MM:SS from persisted start time and serverNow and shows pending states", () => {
    const runningHtml = renderToStaticMarkup(
      React.createElement(Timer, {
        activity: makeActivity({
          timerStartedAt: "2026-12-14T10:57:57.000Z",
        }),
        serverNow: "2026-12-14T12:00:00.000Z",
        timeZone: "UTC",
        pending: false,
        error: "",
        onStart: noop,
        onStop: noop,
      }),
    );

    expect(runningHtml).toContain("01:02:03");
    expect(runningHtml).toContain("Running");
    expect(runningHtml).toContain("Stop timer");

    const pendingStopHtml = renderToStaticMarkup(
      React.createElement(Timer, {
        activity: makeActivity({
          timerStartedAt: "2026-12-14T10:57:57.000Z",
        }),
        serverNow: "2026-12-14T12:00:00.000Z",
        timeZone: "UTC",
        pending: true,
        error: "",
        onStart: noop,
        onStop: noop,
      }),
    );

    expect(pendingStopHtml).toContain("Stopping…");
    expect(pendingStopHtml).toContain("disabled");
  });
});

describe("TrackerClock", () => {
  it("renders shadcn progress for activities with targets on the clock page", () => {
    const html = renderToStaticMarkup(
      React.createElement(TrackerClock, {
        trackedActivities: [
          makeActivity({
            totalSeconds: parseDurationToSeconds("400"),
            targetSeconds: parseDurationToSeconds("500"),
            timerStartedAt: "2026-12-14T11:00:00.000Z",
          }),
        ],
        serverNow: "2026-12-14T12:00:00.000Z",
        todayKey: "2026-12-14",
        timeZone: "UTC",
      }),
    );

    expect(html).toContain("400h of 500h");
    expect(html).toContain("80% · 100h remaining");
    expect(html).toContain('data-slot="progress"');
    expect(html).toContain('role="progressbar"');
    expect(html).toContain('aria-valuenow="80"');
    expect(html).toContain("01:00:00");
  });
});
