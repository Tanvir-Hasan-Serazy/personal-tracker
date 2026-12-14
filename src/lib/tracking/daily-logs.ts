import "server-only";

import { BodyPart } from "@/generated/prisma/enums";
import { prisma } from "@/lib/prisma";
import type { BodyPartLabel, DailyLogInput } from "@/lib/schema/daily-log";
import {
  dateKeyFromUtcDate,
  utcDateFromDateKey,
} from "@/lib/tracking/dates";

export type DailyLogEntry = {
  dateKey: string;
  calories: number;
  bodyParts: BodyPartLabel[];
};

const BODY_PART_TO_PRISMA: Record<BodyPartLabel, BodyPart> = {
  Legs: BodyPart.LEGS,
  Back: BodyPart.BACK,
  Chest: BodyPart.CHEST,
  Shoulders: BodyPart.SHOULDERS,
  Arms: BodyPart.ARMS,
  Core: BodyPart.CORE,
  Glutes: BodyPart.GLUTES,
  Cardio: BodyPart.CARDIO,
  "Full Body": BodyPart.FULL_BODY,
};

const PRISMA_TO_BODY_PART = new Map<BodyPart, BodyPartLabel>(
  (Object.entries(BODY_PART_TO_PRISMA) as Array<[BodyPartLabel, BodyPart]>).map(
    ([label, enumValue]) => [enumValue, label],
  ),
);

function mapDailyLogRow(row: {
  logDate: Date;
  calories: number;
  bodyParts: BodyPart[];
}): DailyLogEntry {
  return {
    dateKey: dateKeyFromUtcDate(row.logDate),
    calories: row.calories,
    bodyParts: row.bodyParts
      .map((part) => PRISMA_TO_BODY_PART.get(part))
      .filter((label): label is BodyPartLabel => label !== undefined),
  };
}

export async function getDailyLogByDate(
  dateKey: string,
): Promise<DailyLogEntry | null> {
  const row = await prisma.dailyLog.findUnique({
    where: { logDate: utcDateFromDateKey(dateKey) },
    select: {
      logDate: true,
      calories: true,
      bodyParts: true,
    },
  });

  return row ? mapDailyLogRow(row) : null;
}

export async function listDailyLogsByDateKeys(
  dateKeys: string[],
): Promise<DailyLogEntry[]> {
  if (dateKeys.length === 0) return [];

  const rows = await prisma.dailyLog.findMany({
    where: {
      logDate: { in: dateKeys.map(utcDateFromDateKey) },
    },
    orderBy: { logDate: "desc" },
    select: {
      logDate: true,
      calories: true,
      bodyParts: true,
    },
  });

  return rows.map(mapDailyLogRow);
}

export async function upsertDailyLog(
  input: DailyLogInput,
): Promise<DailyLogEntry> {
  const logDate = utcDateFromDateKey(input.date);
  const prismaBodyParts = Array.from(new Set(input.bodyParts)).map(
    (label) => BODY_PART_TO_PRISMA[label],
  );

  const row = await prisma.dailyLog.upsert({
    where: { logDate },
    create: {
      logDate,
      calories: input.calories,
      bodyParts: prismaBodyParts,
    },
    update: {
      calories: input.calories,
      bodyParts: prismaBodyParts,
    },
    select: {
      logDate: true,
      calories: true,
      bodyParts: true,
    },
  });

  return mapDailyLogRow(row);
}
