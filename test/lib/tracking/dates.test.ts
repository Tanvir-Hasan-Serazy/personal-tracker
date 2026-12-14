import { afterEach, describe, expect, it, vi } from "vitest";

import {
  addDateKeyDays,
  addMonthKey,
  assertTimeZone,
  getDateKey,
  getMonthKey,
  getRecentDateKeys,
  getTodayDateKey,
  isDateKey,
  isFutureDateKey,
  splitSecondsByLocalDay,
} from "@/lib/tracking/dates";

describe("calendar date helpers", () => {
  it("formats dates in the requested timezone", () => {
    const instant = new Date("2026-12-14T01:30:00.000Z");

    expect(getDateKey(instant, "UTC")).toBe("2026-12-14");
    expect(getDateKey(instant, "America/New_York")).toBe("2026-12-13");
  });

  it("adds days across month and year boundaries", () => {
    expect(addDateKeyDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDateKeyDays("2026-03-01", -1)).toBe("2026-02-28");
  });

  it("adds months across year boundaries", () => {
    expect(addMonthKey("2026-12", 1)).toBe("2027-01");
    expect(addMonthKey("2026-01", -1)).toBe("2025-12");
  });

  it("derives the month key from a date key", () => {
    expect(getMonthKey("2026-12-14")).toBe("2026-12");
  });

  it("validates date keys and timezones", () => {
    expect(isDateKey("2026-02-29")).toBe(false);
    expect(isDateKey("2026-12-14")).toBe(true);
    expect(() => assertTimeZone("Not/A-Timezone")).toThrow();
  });
});

describe("daily-log date helpers", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.useRealTimers();
  });

  it("derives today's date key across non-UTC midnight crossings", () => {
    // 2026-12-02T18:30:00Z is already 2026-12-03 00:30 in Asia/Dhaka (+06:00).
    const instant = new Date("2026-12-02T18:30:00.000Z");

    expect(getTodayDateKey(instant, "UTC")).toBe("2026-12-02");
    expect(getTodayDateKey(instant, "Asia/Dhaka")).toBe("2026-12-03");
    expect(getTodayDateKey(instant, "America/New_York")).toBe("2026-12-02");

    vi.useFakeTimers();
    vi.setSystemTime(instant);
    vi.stubEnv("APP_TIMEZONE", "Asia/Dhaka");
    expect(getTodayDateKey()).toBe("2026-12-03");
  });

  it("builds the recent seven date keys in reverse chronological order across month and year boundaries", () => {
    expect(getRecentDateKeys("2026-03-03")).toEqual([
      "2026-03-03",
      "2026-03-02",
      "2026-03-01",
      "2026-02-28",
      "2026-02-27",
      "2026-02-26",
      "2026-02-25",
    ]);

    expect(getRecentDateKeys("2027-01-02")).toEqual([
      "2027-01-02",
      "2027-01-01",
      "2026-12-31",
      "2026-12-30",
      "2026-12-29",
      "2026-12-28",
      "2026-12-27",
    ]);
  });

  it("derives recent seven date keys using APP_TIMEZONE across a non-UTC midnight and month boundary", () => {
    // 2026-11-30T19:15:00Z is 2026-12-01 01:15 in Asia/Dhaka (+06:00).
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-11-30T19:15:00.000Z"));
    vi.stubEnv("APP_TIMEZONE", "Asia/Dhaka");

    expect(getRecentDateKeys()).toEqual([
      "2026-12-01",
      "2026-11-30",
      "2026-11-29",
      "2026-11-28",
      "2026-11-27",
      "2026-11-26",
      "2026-11-25",
    ]);
  });

  it("checks future dates against today in the configured timezone", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-02T18:30:00.000Z"));
    vi.stubEnv("APP_TIMEZONE", "Asia/Dhaka");

    // In Asia/Dhaka today is 2026-12-03, even though UTC is 2026-12-02.
    expect(isFutureDateKey("2026-12-02")).toBe(false);
    expect(isFutureDateKey("2026-12-03")).toBe(false);
    expect(isFutureDateKey("2026-12-04")).toBe(true);
    expect(isFutureDateKey("2026-12-03", "2026-12-02")).toBe(true);
    expect(isFutureDateKey("2026-03-01", "2026-02-28")).toBe(true);
    expect(() => isFutureDateKey("2026-02-29", "2026-03-01")).toThrow();
  });
});

describe("splitSecondsByLocalDay", () => {
  it("returns no segments for zero, sub-second, or negative durations", () => {
    expect(
      splitSecondsByLocalDay(
        "2026-12-14T10:00:00.000Z",
        "2026-12-14T10:00:00.000Z",
        "UTC",
      ),
    ).toEqual([]);
    expect(
      splitSecondsByLocalDay(
        "2026-12-14T10:00:00.100Z",
        "2026-12-14T10:00:00.999Z",
        "UTC",
      ),
    ).toEqual([]);
    expect(
      splitSecondsByLocalDay(
        "2026-12-14T10:00:05.000Z",
        "2026-12-14T10:00:00.000Z",
        "UTC",
      ),
    ).toEqual([]);
  });

  it("keeps a same-day session on one date", () => {
    expect(
      splitSecondsByLocalDay(
        "2026-12-14T10:00:00.000Z",
        "2026-12-14T12:00:00.000Z",
        "UTC",
      ),
    ).toEqual([{ dateKey: "2026-12-14", seconds: 7_200 }]);
  });

  it("does not create a segment for an exact-midnight end and starts cleanly at midnight", () => {
    expect(
      splitSecondsByLocalDay(
        "2026-12-13T22:00:00.000Z",
        "2026-12-14T00:00:00.000Z",
        "UTC",
      ),
    ).toEqual([{ dateKey: "2026-12-13", seconds: 7_200 }]);
    expect(
      splitSecondsByLocalDay(
        "2026-12-14T00:00:00.000Z",
        "2026-12-14T01:00:00.000Z",
        "UTC",
      ),
    ).toEqual([{ dateKey: "2026-12-14", seconds: 3_600 }]);
  });

  it("splits multi-day sessions in order", () => {
    expect(
      splitSecondsByLocalDay(
        "2026-12-13T22:00:00.000Z",
        "2026-12-15T02:00:00.000Z",
        "UTC",
      ),
    ).toEqual([
      { dateKey: "2026-12-13", seconds: 7_200 },
      { dateKey: "2026-12-14", seconds: 86_400 },
      { dateKey: "2026-12-15", seconds: 7_200 },
    ]);
  });

  it("splits across a month and year boundary", () => {
    expect(
      splitSecondsByLocalDay(
        "2026-12-31T23:00:00.000Z",
        "2027-01-01T01:00:00.000Z",
        "UTC",
      ),
    ).toEqual([
      { dateKey: "2026-12-31", seconds: 3_600 },
      { dateKey: "2027-01-01", seconds: 3_600 },
    ]);
  });

  it("handles a spring-forward day with 23 local hours", () => {
    expect(
      splitSecondsByLocalDay(
        "2026-03-07T05:00:00.000Z",
        "2026-03-09T04:00:00.000Z",
        "America/New_York",
      ),
    ).toEqual([
      { dateKey: "2026-03-07", seconds: 86_400 },
      { dateKey: "2026-03-08", seconds: 82_800 },
    ]);
  });

  it("handles a fall-back day with 25 local hours", () => {
    expect(
      splitSecondsByLocalDay(
        "2026-10-31T04:00:00.000Z",
        "2026-11-02T05:00:00.000Z",
        "America/New_York",
      ),
    ).toEqual([
      { dateKey: "2026-10-31", seconds: 86_400 },
      { dateKey: "2026-11-01", seconds: 90_000 },
    ]);
  });

  it("uses the application-local date rather than the UTC date", () => {
    expect(
      splitSecondsByLocalDay(
        "2026-12-14T00:30:00.000Z",
        "2026-12-14T01:30:00.000Z",
        "America/New_York",
      ),
    ).toEqual([{ dateKey: "2026-12-13", seconds: 3_600 }]);
  });

  it("attributes whole seconds consistently with sub-second inputs and matches elapsed seconds", () => {
    const cases: Array<[string, string, string]> = [
      ["2026-12-14T10:00:00.900Z", "2026-12-14T10:00:02.100Z", "UTC"],
      ["2026-12-13T23:59:58.750Z", "2026-12-14T00:00:01.250Z", "UTC"],
      [
        "2026-03-08T06:30:00.400Z",
        "2026-03-08T08:30:00.800Z",
        "America/New_York",
      ],
    ];

    for (const [start, end, tz] of cases) {
      const segments = splitSecondsByLocalDay(start, end, tz);
      const expectedTotal = Math.floor(
        (new Date(end).getTime() - new Date(start).getTime()) / 1000,
      );

      expect(
        segments.reduce((total, segment) => total + segment.seconds, 0),
      ).toBe(expectedTotal);
    }
  });
});
