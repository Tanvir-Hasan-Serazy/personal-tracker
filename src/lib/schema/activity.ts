import { z } from "zod";

import { parseDurationToSeconds } from "@/lib/tracking/duration";

const durationInputSchema = z
  .string()
  .trim()
  .min(1, "Duration is required.")
  .refine(
    (value) => {
      try {
        parseDurationToSeconds(value);
        return true;
      } catch {
        return false;
      }
    },
    "Enter hours as a number or h:mm, such as 9.5 or 9:30.",
  )
  .transform((value) => parseDurationToSeconds(value));

const optionalTargetInputSchema = z.preprocess(
  (value) => (value === "" || value === null ? undefined : value),
  durationInputSchema
    .optional()
    .refine(
      (seconds) => seconds === undefined || seconds > 0,
      "Target must be greater than zero.",
    ),
);

export const activityNameSchema = z
  .string()
  .trim()
  .min(1, "Activity name is required.");

export const activityIdSchema = z.string().uuid("Invalid activity ID.");

export const createActivitySchema = z.object({
  name: activityNameSchema,
  startingTotal: durationInputSchema,
  target: optionalTargetInputSchema,
});

export const updateActivitySchema = z.object({
  name: activityNameSchema,
  total: durationInputSchema,
  target: optionalTargetInputSchema,
});

export type CreateActivityInput = z.infer<typeof createActivitySchema>;
export type UpdateActivityInput = z.infer<typeof updateActivitySchema>;
