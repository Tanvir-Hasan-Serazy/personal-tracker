"use server";

import { revalidatePath } from "next/cache";

import { requireSession } from "@/lib/auth/session";
import {
  type ActionResult,
  validationErrors,
} from "@/lib/schema/action-result";
import { dailyLogSchema } from "@/lib/schema/daily-log";
import { upsertDailyLog } from "@/lib/tracking/daily-logs";

export async function saveDailyLogAction(
  formData: FormData,
): Promise<ActionResult> {
  await requireSession();

  const bodyParts = formData
    .getAll("bodyParts")
    .filter((value): value is string => typeof value === "string");

  const parsed = dailyLogSchema.safeParse({
    date: formData.get("date"),
    calories: formData.get("calories"),
    bodyParts,
  });

  if (!parsed.success) {
    return {
      error: "Check the daily check-in details and try again.",
      fieldErrors: validationErrors(parsed.error.issues),
    };
  }

  try {
    await upsertDailyLog(parsed.data);
    revalidatePath("/");
    return { success: true };
  } catch {
    return { error: "Could not save your daily check-in. Please try again." };
  }
}
