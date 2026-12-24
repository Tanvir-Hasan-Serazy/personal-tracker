import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/app/actions/tracking", () => ({
  getActivityCalendarDaysAction: vi.fn(),
}));
import { ActivityCalendar } from "@/components/tracker/ActivityCalendar";

describe("ActivityCalendar", () => {
  it("renders completed, empty, today, and future dates with accessible status", () => {
    const html = renderToStaticMarkup(
      React.createElement(ActivityCalendar, {
        activityId: "00000000-0000-4000-8000-000000000001",
        activityName: "Writing",
        days: [{ dateKey: "2026-12-13", trackedSeconds: 3_600 }],
        color: "var(--chart-2)",
        todayKey: "2026-12-14",
        currentMonthKey: "2026-12",
      }),
    );

    expect(html).toContain('aria-label="Sun, Dec 13, 2026: 1h tracked"');
    expect(html).toContain('aria-label="Mon, Dec 14, 2026: No time tracked"');
    expect(html).toContain('aria-current="date"');
    expect(html).toContain(
      'aria-label="Tue, Dec 15, 2026: No time tracked, future date"',
    );
    expect(html).toContain("Completed");
    expect(html).toContain("Today");
    expect(html).toContain("Future");
    expect(html).toContain("motion-reduce:transition-none");
  });

  it("starts from the server-provided month and disables forward navigation", () => {
    const html = renderToStaticMarkup(
      React.createElement(ActivityCalendar, {
        activityId: "00000000-0000-4000-8000-000000000001",
        activityName: "Reading",
        days: [],
        color: "var(--chart-2)",
        todayKey: "2027-01-02",
        currentMonthKey: "2027-01",
      }),
    );

    expect(html).toContain("January 2027");
    expect(html).toContain('aria-label="Previous month"');
    expect(html).toContain('aria-label="Next month"');
    expect(html).toMatch(/aria-label="Next month"[^>]*disabled/);
    expect(html).toContain('aria-label="Reading monthly activity calendar"');
  });
});
