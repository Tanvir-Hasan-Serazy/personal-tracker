import { z } from "zod";

import {
  getTodayDateKey,
  isDateKey,
  isFutureDateKey,
} from "@/lib/tracking/dates";

export const MAX_DAILY_CALORIES = 100_000;

export const BODY_PARTS = [
  "Legs",
  "Back",
  "Chest",
  "Shoulders",
  "Arms",
  "Core",
  "Glutes",
  "Cardio",
  "Full Body",
] as const;

export type BodyPartLabel = (typeof BODY_PARTS)[number];

function parseCaloriesInput(value: unknown): number | typeof z.NEVER {
  if (typeof value === "number") {
    return Number.isInteger(value) ? value : Number.NaN;
  }

  if (typeof value !== "string") {
    return Number.NaN;
  }

  const trimmed = value.trim();
  if (!trimmed) {
    return Number.NaN;
  }

  if (!/^(?:\d+|\d{1,3}(?:,\d{3})+)$/.test(trimmed)) {
    return Number.NaN;
  }

  return Number(trimmed.replaceAll(",", ""));
}

export const caloriesSchema = z.preprocess(
  (value) => parseCaloriesInput(value),
  z
    .number({
      error: "Enter a whole number of calories from 0 to 100,000.",
    })
    .int("Calories must be a whole number.")
    .min(0, "Calories must be 0 or greater.")
    .max(MAX_DAILY_CALORIES, "Calories cannot exceed 100,000."),
);

export const bodyPartSchema = z.enum(BODY_PARTS, {
  error: "Select valid workout body parts.",
});

export const bodyPartsSchema = z
  .array(bodyPartSchema)
  .default([])
  .transform((parts) => Array.from(new Set(parts)));

export function createDailyLogDateSchema(todayKey?: string) {
  return z
    .string({ error: "Select a valid date." })
    .trim()
    .refine(isDateKey, "Enter a valid calendar date.")
    .refine(
      (dateKey) => !isFutureDateKey(dateKey, todayKey ?? getTodayDateKey()),
      "Future dates cannot be logged.",
    );
}

export const dailyLogDateSchema = createDailyLogDateSchema();

export function createDailyLogSchema(todayKey?: string) {
  return z.object({
    date: createDailyLogDateSchema(todayKey),
    calories: caloriesSchema,
    bodyParts: bodyPartsSchema,
  });
}

export const dailyLogSchema = createDailyLogSchema();

export type DailyLogInput = z.infer<typeof dailyLogSchema>;
