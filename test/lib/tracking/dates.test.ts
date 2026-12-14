import { describe, expect, it } from "vitest";

import {
  addDateKeyDays,
  addMonthKey,
  assertTimeZone,
  getDateKey,
  getMonthKey,
  isDateKey,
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

describe("splitSecondsByLocalDay", () => {
  it("returns no segments for zero or negative durations", () => {
    expect(
      splitSecondsByLocalDay(
        "2026-12-14T10:00:00.000Z",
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

  it("does not create a segment for an exact-midnight end", () => {
    expect(
      splitSecondsByLocalDay(
        "2026-12-13T22:00:00.000Z",
        "2026-12-14T00:00:00.000Z",
        "UTC",
      ),
    ).toEqual([{ dateKey: "2026-12-13", seconds: 7_200 }]);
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

  it("attributes whole seconds consistently with sub-second inputs", () => {
    const segments = splitSecondsByLocalDay(
      "2026-12-14T10:00:00.900Z",
      "2026-12-14T10:00:02.100Z",
      "UTC",
    );

    expect(segments.reduce((total, segment) => total + segment.seconds, 0)).toBe(
      1,
    );
    expect(segments[0].dateKey).toBe("2026-12-14");
  });
});
