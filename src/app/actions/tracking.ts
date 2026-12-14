"use server";

import { revalidatePath } from "next/cache";

import {
  ActivityNotFoundError,
  createActivity,
  deleteActivity,
  DuplicateActivityNameError,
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
import { requireSession } from "@/lib/auth/session";

type ActionResult =
  | { success: true }
  | { error: string; fieldErrors?: Record<string, string[]> };

function validationErrors(
  issues: Array<{ path: PropertyKey[]; message: string }>,
): Record<string, string[]> {
  const errors: Record<string, string[]> = {};

  for (const issue of issues) {
    const field = issue.path[0]?.toString() ?? "_form";
    (errors[field] ??= []).push(issue.message);
  }

  return errors;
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
    await operation(id.data);
    revalidateTrackingRoutes();
    return { success: true };
  } catch (error) {
    return actionError(error, "Could not update the timer. Please try again.");
  }
}

export async function startTimerAction(
  formData: FormData,
): Promise<ActionResult> {
  return runTimerAction(formData, startTimer);
}

export async function stopTimerAction(
  formData: FormData,
): Promise<ActionResult> {
  return runTimerAction(formData, stopTimer);
}

export async function switchTimerAction(
  formData: FormData,
): Promise<ActionResult> {
  return runTimerAction(formData, switchTimer);
}
