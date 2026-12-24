"use server";

import { revalidatePath } from "next/cache";

import {
  ActivityNotFoundError,
  createActivity,
  deleteActivity,
  DuplicateActivityNameError,
  listActivityDaysForMonth,
  updateActivity,
} from "@/lib/tracking/activities";
import {
  startTimer,
  stopTimer,
  switchTimer,
  TimerActivityNotFoundError,
} from "@/lib/tracking/timers";
import {
  activityIdSchema,
  createActivitySchema,
  updateActivitySchema,
} from "@/lib/schema/activity";
import {
  type ActionResult,
  validationErrors,
} from "@/lib/schema/action-result";
import { requireSession } from "@/lib/auth/session";
import { addMonthKey, getMonthKey, isDateKey } from "@/lib/tracking/dates";

export async function getActivityCalendarDaysAction(
  activityId: string,
  monthKey: string,
) {
  await requireSession();
  const id = activityIdSchema.safeParse(activityId);
  const monthDateKey = `${monthKey}-01`;

  if (
    !id.success ||
    !/^\d{4}-\d{2}$/.test(monthKey) ||
    !isDateKey(monthDateKey) ||
    getMonthKey(monthDateKey) !== monthKey
  ) {
    return { error: "Invalid calendar month.", days: [] };
  }

  // Validate the next-month calculation too, including the year boundary.
  const nextMonth = addMonthKey(monthKey, 1);
  if (!isDateKey(`${nextMonth}-01`)) {
    return { error: "Invalid calendar month.", days: [] };
  }

  return { days: await listActivityDaysForMonth(id.data, monthKey) };
}

function revalidateTrackingRoutes() {
  revalidatePath("/");
  revalidatePath("/clock");
}

function actionError(error: unknown, fallback: string): ActionResult {
  if (error instanceof DuplicateActivityNameError) {
    return { error: "An activity with this name already exists." };
  }
  if (
    error instanceof ActivityNotFoundError ||
    error instanceof TimerActivityNotFoundError
  ) {
    return { error: "That activity could not be found." };
  }
  return { error: fallback };
}

export async function createActivityAction(
  formData: FormData,
): Promise<ActionResult> {
  await requireSession();

  const parsed = createActivitySchema.safeParse({
    name: formData.get("name"),
    startingTotal: formData.get("startingTotal"),
    target: formData.get("target"),
  });
  if (!parsed.success) {
    return {
      error: "Check the activity details and try again.",
      fieldErrors: validationErrors(parsed.error.issues),
    };
  }

  try {
    await createActivity(parsed.data);
    revalidateTrackingRoutes();
    return { success: true };
  } catch (error) {
    return actionError(error, "Could not create the activity. Please try again.");
  }
}

export async function updateActivityAction(
  formData: FormData,
): Promise<ActionResult> {
  await requireSession();

  const id = activityIdSchema.safeParse(formData.get("id"));
  const parsed = updateActivitySchema.safeParse({
    name: formData.get("name"),
    total: formData.get("total"),
    target: formData.get("target"),
  });
  if (!id.success || !parsed.success) {
    return {
      error: "Check the activity details and try again.",
      fieldErrors: {
        ...(!id.success
          ? { id: id.error.issues.map((issue) => issue.message) }
          : {}),
        ...(!parsed.success
          ? validationErrors(parsed.error.issues)
          : {}),
      },
    };
  }

  try {
    await updateActivity(id.data, parsed.data);
    revalidateTrackingRoutes();
    return { success: true };
  } catch (error) {
    return actionError(error, "Could not update the activity. Please try again.");
  }
}

export async function deleteActivityAction(
  formData: FormData,
): Promise<ActionResult> {
  await requireSession();

  const id = activityIdSchema.safeParse(formData.get("id"));
  if (!id.success) {
    return {
      error: "Invalid activity.",
      fieldErrors: { id: id.error.issues.map((issue) => issue.message) },
    };
  }

  try {
    await deleteActivity(id.data);
    revalidateTrackingRoutes();
    return { success: true };
  } catch (error) {
    return actionError(error, "Could not delete the activity. Please try again.");
  }
}

async function runTimerAction(
  formData: FormData,
  operation: (activityId: string) => Promise<unknown>,
  operationName: "start" | "stop" | "switch",
): Promise<ActionResult> {
  const actionStartedAt = performance.now();
  const timings: Record<string, number> = {};

  let stageStartedAt = performance.now();
  await requireSession();
  timings.sessionMs = Math.round(performance.now() - stageStartedAt);

  const id = activityIdSchema.safeParse(formData.get("id"));
  if (!id.success) {
    return {
      error: "Invalid activity.",
      fieldErrors: { id: id.error.issues.map((issue) => issue.message) },
    };
  }

  try {
    stageStartedAt = performance.now();
    await operation(id.data);
    timings.databaseMs = Math.round(performance.now() - stageStartedAt);

    stageStartedAt = performance.now();
    revalidateTrackingRoutes();
    timings.revalidationCallMs = Math.round(performance.now() - stageStartedAt);
    timings.actionMs = Math.round(performance.now() - actionStartedAt);
    console.info(
      "[timer-action-timing]",
      JSON.stringify({ operation: operationName, ...timings }),
    );
    return { success: true };
  } catch (error) {
    return actionError(error, "Could not update the timer. Please try again.");
  }
}

export async function startTimerAction(
  formData: FormData,
): Promise<ActionResult> {
  return runTimerAction(formData, startTimer, "start");
}

export async function stopTimerAction(
  formData: FormData,
): Promise<ActionResult> {
  return runTimerAction(formData, stopTimer, "stop");
}

export async function switchTimerAction(
  formData: FormData,
): Promise<ActionResult> {
  return runTimerAction(formData, switchTimer, "switch");
}
