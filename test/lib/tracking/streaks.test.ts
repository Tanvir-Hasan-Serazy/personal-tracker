import { describe, expect, it } from "vitest";

import { calculateStreaks } from "@/lib/tracking/streaks";

describe("calculateStreaks", () => {
  it("starts a streak at one completed day and increments it on the next consecutive day", () => {
    expect(calculateStreaks(["2026-12-13"], "2026-12-13")).toEqual({
      current: 1,
      longest: 1,
    });
    expect(
      calculateStreaks(["2026-12-13", "2026-12-14"], "2026-12-14"),
    ).toEqual({ current: 2, longest: 2 });
  });

  it("counts a run ending today", () => {
    expect(
      calculateStreaks(
        ["2026-12-12", "2026-12-13", "2026-12-14"],
        "2026-12-14",
      ),
    ).toEqual({ current: 3, longest: 3 });
  });

  it("keeps yesterday's run alive when today is not complete", () => {
    expect(
      calculateStreaks(["2026-12-12", "2026-12-13"], "2026-12-14"),
    ).toEqual({ current: 2, longest: 2 });
  });

  it("resets the current streak after a gap", () => {
    expect(calculateStreaks(["2026-12-01", "2026-12-03"], "2026-12-04")).toEqual(
      { current: 1, longest: 1 },
    );
  });

  it("returns zero for an activity with no complete dates", () => {
    expect(calculateStreaks([], "2026-12-14")).toEqual({
      current: 0,
      longest: 0,
    });
  });

  it("keeps the longest run separately from the current one", () => {
    expect(
      calculateStreaks(
        [
          "2026-12-01",
          "2026-12-02",
          "2026-12-03",
          "2026-12-10",
          "2026-12-11",
          "2026-12-12",
          "2026-12-13",
          "2026-12-14",
        ],
        "2026-12-20",
      ),
    ).toEqual({ current: 0, longest: 5 });
  });

  it("keeps one value for tied runs", () => {
    expect(
      calculateStreaks(
        [
          "2026-12-01",
          "2026-12-02",
          "2026-12-03",
          "2026-12-04",
          "2026-12-10",
          "2026-12-11",
          "2026-12-12",
          "2026-12-13",
        ],
        "2026-12-20",
      ),
    ).toEqual({ current: 0, longest: 4 });
  });

  it("counts a streak across a month and year boundary", () => {
    expect(calculateStreaks(["2026-12-31", "2027-01-01"], "2027-01-01")).toEqual(
      { current: 2, longest: 2 },
    );
  });

  it("ignores future and invalid dates", () => {
    expect(
      calculateStreaks(
        ["2026-12-13", "2026-12-14", "2026-12-15", "not-a-date"],
        "2026-12-14",
      ),
    ).toEqual({ current: 2, longest: 2 });
  });
});
