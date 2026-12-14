import { afterEach, describe, expect, it, vi } from "vitest";

import {
  BODY_PARTS,
  bodyPartsSchema,
  caloriesSchema,
  createDailyLogDateSchema,
  createDailyLogSchema,
  dailyLogDateSchema,
  dailyLogSchema,
} from "@/lib/schema/daily-log";

describe("caloriesSchema", () => {
  it.each([
    [0, 0],
    ["0", 0],
    [2150, 2150],
    ["2,150", 2150],
    [100_000, 100_000],
    ["100,000", 100_000],
    [" 2150 ", 2150],
  ])("accepts %j as %i", (input, expected) => {
    expect(caloriesSchema.parse(input)).toBe(expected);
  });

  it.each([
    "",
    "   ",
    null,
    undefined,
    -1,
    "-1",
    2150.5,
    "2150.5",
    100_001,
    "100,001",
    "21,50",
    "abc",
    "2,150 kcal",
    Number.NaN,
    Number.POSITIVE_INFINITY,
  ])("rejects invalid calories %j", (input) => {
    expect(() => caloriesSchema.parse(input)).toThrow();
  });
});

describe("bodyPartsSchema", () => {
  it("accepts all supported body parts", () => {
    expect(bodyPartsSchema.parse([...BODY_PARTS])).toEqual([...BODY_PARTS]);
  });

  it("accepts empty and omitted selections", () => {
    expect(bodyPartsSchema.parse([])).toEqual([]);
    expect(bodyPartsSchema.parse(undefined)).toEqual([]);
  });

  it("deduplicates repeated body-part selections while preserving order", () => {
    expect(
      bodyPartsSchema.parse(["Legs", "Back", "Legs", "Core", "Back"]),
    ).toEqual(["Legs", "Back", "Core"]);
  });

  it("rejects unsupported body parts", () => {
    expect(() => bodyPartsSchema.parse(["Legs", "Neck"])).toThrow();
  });
});

describe("dailyLogDateSchema and dailyLogSchema", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.useRealTimers();
  });

  it("accepts today and past dates and rejects future or invalid dates", () => {
    const schema = createDailyLogDateSchema("2026-12-14");

    expect(schema.parse("2026-12-14")).toBe("2026-12-14");
    expect(schema.parse("2026-12-01")).toBe("2026-12-01");
    expect(() => schema.parse("2026-12-15")).toThrow(
      "Future dates cannot be logged.",
    );
    expect(() => schema.parse("2026-02-29")).toThrow();
    expect(() => schema.parse("2026-13-01")).toThrow();
    expect(() => schema.parse("12/14/2026")).toThrow();
    expect(() => schema.parse("")).toThrow();
  });

  it("uses APP_TIMEZONE when checking future dates dynamically", () => {
    vi.useFakeTimers();
    // 2026-12-02T18:30:00Z is 2026-12-03 00:30 in Asia/Dhaka (+06:00).
    vi.setSystemTime(new Date("2026-12-02T18:30:00.000Z"));
    vi.stubEnv("APP_TIMEZONE", "Asia/Dhaka");

    expect(dailyLogDateSchema.parse("2026-12-03")).toBe("2026-12-03");
    expect(() => dailyLogDateSchema.parse("2026-12-04")).toThrow(
      "Future dates cannot be logged.",
    );
  });

  it("validates a complete daily log payload and deduplicates body parts", () => {
    const schema = createDailyLogSchema("2026-12-14");

    expect(
      schema.parse({
        date: "2026-12-14",
        calories: "2,150",
        bodyParts: ["Legs", "Back", "Legs", "Core"],
      }),
    ).toEqual({
      date: "2026-12-14",
      calories: 2150,
      bodyParts: ["Legs", "Back", "Core"],
    });

    expect(() =>
      dailyLogSchema.parse({
        date: "2099-01-01",
        calories: 2000,
        bodyParts: [],
      }),
    ).toThrow();
  });
});
