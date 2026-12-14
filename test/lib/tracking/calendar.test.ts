import { describe, expect, it } from "vitest";

import { getMonthGrid } from "@/lib/tracking/calendar";

describe("getMonthGrid", () => {
  it("builds a Monday-first six-week grid", () => {
    const grid = getMonthGrid("2026-12");

    expect(grid).toHaveLength(42);
    expect(grid[0].dateKey).toBe("2026-11-30");
    expect(grid[0].dayNumber).toBe(30);
    expect(grid[0].inCurrentMonth).toBe(false);
  });

  it("marks days from the displayed month", () => {
    const grid = getMonthGrid("2026-12");
    const decemberDays = grid.filter((day) => day.inCurrentMonth);

    expect(decemberDays).toHaveLength(31);
    expect(decemberDays[0].dateKey).toBe("2026-12-01");
    expect(decemberDays.at(-1)?.dateKey).toBe("2026-12-31");
  });

  it("keeps the grid stable across a year boundary", () => {
    const grid = getMonthGrid("2027-01");

    expect(grid[0].dateKey).toBe("2026-12-28");
    expect(grid[0].inCurrentMonth).toBe(false);
    expect(grid.some((day) => day.dateKey === "2027-01-01")).toBe(true);
  });
});
