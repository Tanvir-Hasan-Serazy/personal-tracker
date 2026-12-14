import { describe, expect, it } from "vitest";

import {
  activityNameSchema,
  createActivitySchema,
  updateActivitySchema,
} from "@/lib/schema/activity";

describe("activityNameSchema", () => {
  it("trims surrounding whitespace", () => {
    expect(activityNameSchema.parse("  Reading  ")).toBe("Reading");
  });

  it.each(["", "   "])("rejects blank names %j", (name) => {
    expect(() => activityNameSchema.parse(name)).toThrow();
  });
});

describe("createActivitySchema", () => {
  it.each([
    ["0", 0],
    ["9.5", 34_200],
    ["9:30", 34_200],
  ])("normalizes starting total %s to %i seconds", (startingTotal, expected) => {
    expect(
      createActivitySchema.parse({ name: "Reading", startingTotal }).startingTotal,
    ).toBe(expected);
  });

  it("normalizes equivalent target formats to the same seconds", () => {
    const decimal = createActivitySchema.parse({
      name: "Reading",
      startingTotal: "0",
      target: "9.5",
    });
    const hoursAndMinutes = createActivitySchema.parse({
      name: "Reading",
      startingTotal: "0",
      target: "9:30",
    });

    expect(decimal.target).toBe(34_200);
    expect(hoursAndMinutes.target).toBe(decimal.target);
  });

  it("accepts an omitted or blank optional target", () => {
    expect(
      createActivitySchema.parse({
        name: "Reading",
        startingTotal: "0",
      }).target,
    ).toBeUndefined();
    expect(
      createActivitySchema.parse({
        name: "Reading",
        startingTotal: "0",
        target: "",
      }).target,
    ).toBeUndefined();
    expect(
      createActivitySchema.parse({
        name: "Reading",
        startingTotal: "0",
        target: null,
      }).target,
    ).toBeUndefined();
  });

  it.each([
    {},
    { startingTotal: "" },
    { startingTotal: "-1" },
    { startingTotal: "abc" },
    { startingTotal: "9:30:15" },
    { startingTotal: "1.234" },
    { startingTotal: "0", target: "0" },
    { startingTotal: "0", target: "-1" },
    { startingTotal: "0", target: "invalid" },
  ])("rejects invalid create input: %j", (fields) => {
    expect(() =>
      createActivitySchema.parse({ name: "Reading", ...fields }),
    ).toThrow();
  });
});

describe("updateActivitySchema", () => {
  it("normalizes the editable total and target to seconds", () => {
    expect(
      updateActivitySchema.parse({
        name: "Reading",
        total: "9:30",
        target: "10",
      }),
    ).toEqual({ name: "Reading", total: 34_200, target: 36_000 });
  });

  it("requires a total when updating", () => {
    expect(() => updateActivitySchema.parse({ name: "Reading" })).toThrow();
  });
});
