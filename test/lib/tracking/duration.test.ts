import { describe, expect, it } from "vitest";

import {
  formatSecondsAsDuration,
  getRemainingSeconds,
  getRunningDurationSeconds,
  getTargetProgress,
  parseDurationToSeconds,
} from "@/lib/tracking/duration";

describe("parseDurationToSeconds", () => {
  it.each([
    ["0", 0],
    ["9.5", 34_200],
    ["9:30", 34_200],
    [" 1:05 ", 3_900],
    ["0.01", 36],
  ])("parses %s as %i seconds", (value, expected) => {
    expect(parseDurationToSeconds(value)).toBe(expected);
  });

  it.each(["", "   ", "-1", "1:60", "1:2:3", "1:30:00", "1.234", "abc"])(
    "rejects invalid duration %j",
    (value) => {
      expect(() => parseDurationToSeconds(value)).toThrow();
    },
  );
});

describe("formatSecondsAsDuration", () => {
  it.each([
    [0, "0h"],
    [30, "0h"],
    [3_300, "0h 55m"],
    [34_200, "9h 30m"],
    [1_440_000, "400h"],
  ])("formats %i seconds as %s", (seconds, expected) => {
    expect(formatSecondsAsDuration(seconds)).toBe(expected);
  });

  it("rejects negative and non-finite seconds", () => {
    expect(() => formatSecondsAsDuration(-1)).toThrow();
    expect(() => formatSecondsAsDuration(Number.NaN)).toThrow();
    expect(() => formatSecondsAsDuration(Number.POSITIVE_INFINITY)).toThrow();
  });
});

describe("getRunningDurationSeconds", () => {
  it("calculates elapsed whole seconds from date strings", () => {
    expect(
      getRunningDurationSeconds(
        "2026-12-14T10:00:00.000Z",
        "2026-12-14T10:01:30.900Z",
      ),
    ).toBe(90);
  });

  it("accepts Date values", () => {
    expect(
      getRunningDurationSeconds(
        new Date("2026-12-14T10:00:00.000Z"),
        new Date("2026-12-14T10:00:05.000Z"),
      ),
    ).toBe(5);
  });

  it("returns zero when the start time is in the future", () => {
    expect(
      getRunningDurationSeconds(
        "2026-12-14T10:01:00.000Z",
        "2026-12-14T10:00:00.000Z",
      ),
    ).toBe(0);
  });

  it("rejects invalid dates", () => {
    expect(() => getRunningDurationSeconds("not-a-date", new Date())).toThrow();
  });
});

describe("target helpers", () => {
  it("returns progress capped at 100 percent", () => {
    expect(getTargetProgress(25, 100)).toBe(25);
    expect(getTargetProgress(100, 100)).toBe(100);
    expect(getTargetProgress(150, 100)).toBe(100);
  });

  it("returns remaining seconds clamped at zero", () => {
    expect(getRemainingSeconds(25, 100)).toBe(75);
    expect(getRemainingSeconds(100, 100)).toBe(0);
    expect(getRemainingSeconds(150, 100)).toBe(0);
  });

  it("requires a positive target and non-negative finite totals", () => {
    expect(() => getTargetProgress(0, 0)).toThrow();
    expect(() => getRemainingSeconds(0, 0)).toThrow();
    expect(() => getTargetProgress(-1, 100)).toThrow();
    expect(() => getRemainingSeconds(Number.NaN, 100)).toThrow();
  });
});
