import "server-only";

import { Prisma } from "@/generated/prisma/client";
import {
  getAppTimeZone,
  splitSecondsByLocalDay,
  utcDateFromDateKey,
} from "@/lib/tracking/dates";
import { prisma } from "@/lib/prisma";

const MAX_TRANSACTION_ATTEMPTS = 5;

async function commitActivityDays(
  tx: Prisma.TransactionClient,
  activityId: string,
  startedAt: Date,
  endedAt: Date,
  timeZone: string,
) {
  const segments = splitSecondsByLocalDay(startedAt, endedAt, timeZone);

  for (const segment of segments) {
    if (segment.seconds <= 0) continue;

    await tx.activityDay.upsert({
      where: {
        activityId_day: {
          activityId,
          day: utcDateFromDateKey(segment.dateKey),
        },
      },
      create: {
        activityId,
        day: utcDateFromDateKey(segment.dateKey),
        trackedSeconds: segment.seconds,
      },
      update: {
        trackedSeconds: { increment: segment.seconds },
      },
    });
  }
}

export class TimerActivityNotFoundError extends Error {
  constructor() {
    super("Activity not found.");
    this.name = "TimerActivityNotFoundError";
  }
}

class TimerWriteConflictError extends Error {}

const isSerializationConflict = (error: unknown): boolean =>
  typeof error === "object" &&
  error !== null &&
  "code" in error &&
  error.code === "P2034";

/**
 * Starts a timer using database time. Any other running activity is stopped
 * and its elapsed whole seconds are added to its cumulative total first.
 */
export async function startTimer(activityId: string) {
  const timeZone = getAppTimeZone();

  for (let attempt = 1; attempt <= MAX_TRANSACTION_ATTEMPTS; attempt += 1) {
    try {
      return await prisma.$transaction(
        async (tx) => {
          const target = await tx.activity.findUnique({
            where: { id: activityId },
            select: { id: true, timerStartedAt: true },
          });

          if (!target) {
            throw new TimerActivityNotFoundError();
          }

          const runningActivity = await tx.activity.findFirst({
            where: { timerStartedAt: { not: null } },
            select: { id: true, timerStartedAt: true },
          });

          // Starting the already-running activity is intentionally a no-op.
          if (runningActivity?.id === activityId) {
            return target;
          }

          const [{ now }] = await tx.$queryRaw<Array<{ now: Date }>>`
            SELECT CURRENT_TIMESTAMP AS "now"
          `;

          if (runningActivity?.timerStartedAt) {
            const elapsedSeconds = Math.max(
              0,
              Math.floor(
                (now.getTime() - runningActivity.timerStartedAt.getTime()) /
                  1000,
              ),
            );

            const stopped = await tx.activity.updateMany({
              where: {
                id: runningActivity.id,
                timerStartedAt: runningActivity.timerStartedAt,
              },
              data: {
                totalSeconds: { increment: elapsedSeconds },
                timerStartedAt: null,
              },
            });

            if (stopped.count !== 1) {
              throw new TimerWriteConflictError();
            }

            await commitActivityDays(
              tx,
              runningActivity.id,
              runningActivity.timerStartedAt,
              now,
              timeZone,
            );
          }

          const started = await tx.activity.updateMany({
            where: { id: activityId, timerStartedAt: null },
            data: { timerStartedAt: now },
          });

          if (started.count !== 1) {
            throw new TimerWriteConflictError();
          }

          return { id: activityId, timerStartedAt: now };
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch (error) {
      const canRetry =
        isSerializationConflict(error) || error instanceof TimerWriteConflictError;

      if (!canRetry || attempt === MAX_TRANSACTION_ATTEMPTS) {
        throw error;
      }
    }
  }

  // The loop either returns or throws; this is only for TypeScript's control-flow analysis.
  throw new Error("Could not start timer after repeated transaction conflicts.");
}

/**
 * Stops a running timer and adds its elapsed whole seconds to the total.
 * Stopping an inactive timer leaves it unchanged.
 */
export async function stopTimer(activityId: string) {
  const timeZone = getAppTimeZone();

  for (let attempt = 1; attempt <= MAX_TRANSACTION_ATTEMPTS; attempt += 1) {
    try {
      return await prisma.$transaction(
        async (tx) => {
          const activity = await tx.activity.findUnique({
            where: { id: activityId },
            select: {
              id: true,
              totalSeconds: true,
              timerStartedAt: true,
            },
          });

          if (!activity) {
            throw new TimerActivityNotFoundError();
          }

          if (!activity.timerStartedAt) {
            return activity;
          }

          const [{ now }] = await tx.$queryRaw<Array<{ now: Date }>>`
            SELECT CURRENT_TIMESTAMP AS "now"
          `;
          const elapsedSeconds = Math.max(
            0,
            Math.floor(
              (now.getTime() - activity.timerStartedAt.getTime()) / 1000,
            ),
          );

          const stopped = await tx.activity.updateMany({
            where: {
              id: activity.id,
              timerStartedAt: activity.timerStartedAt,
            },
            data: {
              totalSeconds: { increment: elapsedSeconds },
              timerStartedAt: null,
            },
          });

          if (stopped.count !== 1) {
            throw new TimerWriteConflictError();
          }

          await commitActivityDays(
            tx,
            activity.id,
            activity.timerStartedAt,
            now,
            timeZone,
          );

          return {
            ...activity,
            totalSeconds: activity.totalSeconds + elapsedSeconds,
            timerStartedAt: null,
          };
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch (error) {
      const canRetry =
        isSerializationConflict(error) || error instanceof TimerWriteConflictError;

      if (!canRetry || attempt === MAX_TRANSACTION_ATTEMPTS) {
        throw error;
      }
    }
  }

  throw new Error("Could not stop timer after repeated transaction conflicts.");
}

/**
 * Switches to the selected activity. Starting an activity already stops and
 * accumulates any other running timer in the same transaction.
 */
export const switchTimer = (activityId: string) => startTimer(activityId);
