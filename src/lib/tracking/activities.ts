import "server-only";

import { prisma } from "@/lib/prisma";
import type {
  CreateActivityInput,
  UpdateActivityInput,
} from "@/lib/schema/activity";
import { addMonthKey, utcDateFromDateKey } from "@/lib/tracking/dates";

export const listActivities = () => {
  return prisma.activity.findMany({
    orderBy: { createdAt: "asc" },
    include: {
      days: {
        orderBy: { day: "asc" },
        select: {
          day: true,
          trackedSeconds: true,
        },
      },
    },
  });
};

export async function listActivityDaysForMonth(
  activityId: string,
  monthKey: string,
) {
  const startDate = utcDateFromDateKey(`${monthKey}-01`);
  const nextMonthDate = utcDateFromDateKey(`${addMonthKey(monthKey, 1)}-01`);
  const rows = await prisma.activityDay.findMany({
    where: {
      activityId,
      day: { gte: startDate, lt: nextMonthDate },
    },
    orderBy: { day: "asc" },
    select: { day: true, trackedSeconds: true },
  });

  return rows.map((row) => ({
    dateKey: `${row.day.getUTCFullYear()}-${String(row.day.getUTCMonth() + 1).padStart(2, "0")}-${String(row.day.getUTCDate()).padStart(2, "0")}`,
    trackedSeconds: row.trackedSeconds,
  }));
}

export class DuplicateActivityNameError extends Error {
  constructor() {
    super("An activity with this name already exists.");
    this.name = "DuplicateActivityNameError";
  }
}

export class ActivityNotFoundError extends Error {
  constructor() {
    super("Activity not found.");
    this.name = "ActivityNotFoundError";
  }
}

const prismaErrorCode = (error: unknown): string | undefined => {
  if (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    typeof error.code === "string"
  ) {
    return error.code;
  }
  return undefined;
};

export const createActivity = async (input: CreateActivityInput) => {
  const name = input.name.trim();

  const existingActivity = await prisma.activity.findFirst({
    where: {
      name: {
        equals: name,
        mode: "insensitive",
      },
    },
    select: { id: true },
  });

  if (existingActivity) {
    throw new DuplicateActivityNameError();
  }

  try {
    return await prisma.activity.create({
      data: {
        name: name,
        totalSeconds: input.startingTotal,
        targetSeconds: input.target ?? null,
      },
    });
  } catch (error) {
    // The database's exact-name constraint also guards concurrent exact-name creates.
    if (prismaErrorCode(error) === "P2002") {
      throw new DuplicateActivityNameError();
    }
    throw error;
  }
};

export const updateActivity = async (
  id: string,
  input: UpdateActivityInput,
) => {
  const name = input.name.trim();
  const existingActivity = await prisma.activity.findFirst({
    where: {
      name: {
        equals: name,
        mode: "insensitive",
      },
      NOT: { id },
    },
    select: { id: true },
  });

  if (existingActivity) {
    throw new DuplicateActivityNameError();
  }

  try {
    return await prisma.activity.update({
      where: { id },
      data: {
        name,
        totalSeconds: input.total,
        targetSeconds: input.target ?? null,
      },
    });
  } catch (error) {
    if (prismaErrorCode(error) === "P2002") {
      throw new DuplicateActivityNameError();
    }
    if (prismaErrorCode(error) === "P2025") {
      throw new ActivityNotFoundError();
    }
    throw error;
  }
};

export const deleteActivity = async (id: string) => {
  try {
    return await prisma.activity.delete({ where: { id } });
  } catch (error) {
    if (prismaErrorCode(error) === "P2025") {
      throw new ActivityNotFoundError();
    }
    throw error;
  }
};
