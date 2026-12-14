import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  transaction,
  findUnique,
  findFirst,
  updateMany,
  queryRaw,
  upsertActivityDay,
} = vi.hoisted(() => ({
  transaction: vi.fn(),
  findUnique: vi.fn(),
  findFirst: vi.fn(),
  updateMany: vi.fn(),
  queryRaw: vi.fn(),
  upsertActivityDay: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    $transaction: transaction,
  },
}));
vi.mock("server-only", () => ({}));

import {
  startTimer,
  stopTimer,
  switchTimer,
  TimerActivityNotFoundError,
} from "@/lib/tracking/timers";

const databaseNow = new Date("2026-12-14T12:00:00.000Z");

describe("startTimer", () => {
  beforeEach(() => {
    vi.stubEnv("APP_TIMEZONE", "UTC");
    transaction.mockReset();
    findUnique.mockReset();
    findFirst.mockReset();
    updateMany.mockReset().mockResolvedValue({ count: 1 });
    queryRaw.mockReset().mockResolvedValue([{ now: databaseNow }]);
    upsertActivityDay.mockReset().mockResolvedValue({});

    transaction.mockImplementation(
      async (
        callback: (tx: {
          activity: {
            findUnique: typeof findUnique;
            findFirst: typeof findFirst;
            updateMany: typeof updateMany;
          };
          activityDay: { upsert: typeof upsertActivityDay };
          $queryRaw: typeof queryRaw;
        }) => unknown,
      ) =>
        callback({
          activity: { findUnique, findFirst, updateMany },
          activityDay: { upsert: upsertActivityDay },
          $queryRaw: queryRaw,
        }),
    );
  });

  it("starts an inactive activity using database time in a serializable transaction", async () => {
    findUnique.mockResolvedValue({ id: "target", timerStartedAt: null });
    findFirst.mockResolvedValue(null);

    await expect(startTimer("target")).resolves.toEqual({
      id: "target",
      timerStartedAt: databaseNow,
    });

    expect(queryRaw).toHaveBeenCalled();
    expect(updateMany).toHaveBeenCalledWith({
      where: { id: "target", timerStartedAt: null },
      data: { timerStartedAt: databaseNow },
    });
    expect(upsertActivityDay).not.toHaveBeenCalled();
    expect(transaction).toHaveBeenCalledWith(
      expect.any(Function),
      { isolationLevel: "Serializable" },
    );
  });

  it("does not change the start time when the requested activity is already running", async () => {
    const startedAt = new Date("2026-12-14T11:00:00.000Z");
    findUnique.mockResolvedValue({ id: "target", timerStartedAt: startedAt });
    findFirst.mockResolvedValue({ id: "target", timerStartedAt: startedAt });

    await expect(startTimer("target")).resolves.toEqual({
      id: "target",
      timerStartedAt: startedAt,
    });

    expect(queryRaw).not.toHaveBeenCalled();
    expect(updateMany).not.toHaveBeenCalled();
    expect(upsertActivityDay).not.toHaveBeenCalled();
  });

  it("stops the previous timer, adds elapsed seconds, then starts the selected activity", async () => {
    const oldStart = new Date(databaseNow.getTime() - 7_200_000);
    findUnique.mockResolvedValue({ id: "target", timerStartedAt: null });
    findFirst.mockResolvedValue({ id: "previous", timerStartedAt: oldStart });

    await startTimer("target");

    expect(updateMany).toHaveBeenNthCalledWith(1, {
      where: { id: "previous", timerStartedAt: oldStart },
      data: {
        totalSeconds: { increment: 7_200 },
        timerStartedAt: null,
      },
    });
    expect(updateMany).toHaveBeenNthCalledWith(2, {
      where: { id: "target", timerStartedAt: null },
      data: { timerStartedAt: databaseNow },
    });
    expect(upsertActivityDay).toHaveBeenCalledTimes(1);
    expect(upsertActivityDay).toHaveBeenCalledWith({
      where: {
        activityId_day: {
          activityId: "previous",
          day: new Date("2026-12-14T00:00:00.000Z"),
        },
      },
      create: {
        activityId: "previous",
        day: new Date("2026-12-14T00:00:00.000Z"),
        trackedSeconds: 7_200,
      },
      update: { trackedSeconds: { increment: 7_200 } },
    });
  });

  it("throws when the requested activity does not exist", async () => {
    findUnique.mockResolvedValue(null);

    await expect(startTimer("missing")).rejects.toBeInstanceOf(
      TimerActivityNotFoundError,
    );
    expect(updateMany).not.toHaveBeenCalled();
  });

  it("stops a running timer and adds its elapsed seconds", async () => {
    const startedAt = new Date(databaseNow.getTime() - 7_200_000);
    findUnique.mockResolvedValue({
      id: "activity",
      totalSeconds: 300,
      timerStartedAt: startedAt,
    });

    await expect(stopTimer("activity")).resolves.toEqual({
      id: "activity",
      totalSeconds: 7_500,
      timerStartedAt: null,
    });
    expect(updateMany).toHaveBeenCalledWith({
      where: { id: "activity", timerStartedAt: startedAt },
      data: {
        totalSeconds: { increment: 7_200 },
        timerStartedAt: null,
      },
    });
    expect(upsertActivityDay).toHaveBeenCalledWith({
      where: {
        activityId_day: {
          activityId: "activity",
          day: new Date("2026-12-14T00:00:00.000Z"),
        },
      },
      create: {
        activityId: "activity",
        day: new Date("2026-12-14T00:00:00.000Z"),
        trackedSeconds: 7_200,
      },
      update: { trackedSeconds: { increment: 7_200 } },
    });
  });

  it("splits a session crossing local midnight across two activity days", async () => {
    const startedAt = new Date("2026-12-13T23:30:00.000Z");
    findUnique.mockResolvedValue({
      id: "activity",
      totalSeconds: 0,
      timerStartedAt: startedAt,
    });
    queryRaw.mockResolvedValue([
      { now: new Date("2026-12-14T00:30:00.000Z") },
    ]);

    await stopTimer("activity");

    expect(upsertActivityDay).toHaveBeenCalledTimes(2);
    expect(upsertActivityDay).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        where: {
          activityId_day: {
            activityId: "activity",
            day: new Date("2026-12-13T00:00:00.000Z"),
          },
        },
        create: expect.objectContaining({ trackedSeconds: 1_800 }),
      }),
    );
    expect(upsertActivityDay).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        where: {
          activityId_day: {
            activityId: "activity",
            day: new Date("2026-12-14T00:00:00.000Z"),
          },
        },
        create: expect.objectContaining({ trackedSeconds: 1_800 }),
      }),
    );
  });

  it("does not write when stopping an inactive timer", async () => {
    findUnique.mockResolvedValue({
      id: "activity",
      totalSeconds: 300,
      timerStartedAt: null,
    });

    await expect(stopTimer("activity")).resolves.toEqual({
      id: "activity",
      totalSeconds: 300,
      timerStartedAt: null,
    });
    expect(queryRaw).not.toHaveBeenCalled();
    expect(updateMany).not.toHaveBeenCalled();
    expect(upsertActivityDay).not.toHaveBeenCalled();
  });

  it("throws when stopping an activity that does not exist", async () => {
    findUnique.mockResolvedValue(null);

    await expect(stopTimer("missing")).rejects.toBeInstanceOf(
      TimerActivityNotFoundError,
    );
  });

  it("uses the atomic start operation to switch activities", async () => {
    findUnique.mockResolvedValue({ id: "target", timerStartedAt: null });
    findFirst.mockResolvedValue(null);

    await switchTimer("target");

    expect(transaction).toHaveBeenCalledWith(
      expect.any(Function),
      { isolationLevel: "Serializable" },
    );
    expect(updateMany).toHaveBeenCalledWith({
      where: { id: "target", timerStartedAt: null },
      data: { timerStartedAt: databaseNow },
    });
    expect(upsertActivityDay).not.toHaveBeenCalled();
  });

  it("increments the same ActivityDay row across multiple sessions on one date", async () => {
    const firstStart = new Date("2026-12-14T09:00:00.000Z");
    const firstStop = new Date("2026-12-14T09:30:00.000Z");
    const secondStart = new Date("2026-12-14T11:00:00.000Z");
    const secondStop = new Date("2026-12-14T11:45:00.000Z");

    findUnique.mockResolvedValueOnce({
      id: "activity",
      totalSeconds: 0,
      timerStartedAt: firstStart,
    });
    queryRaw.mockResolvedValueOnce([{ now: firstStop }]);
    await stopTimer("activity");

    findUnique.mockResolvedValueOnce({
      id: "activity",
      totalSeconds: 1_800,
      timerStartedAt: secondStart,
    });
    queryRaw.mockResolvedValueOnce([{ now: secondStop }]);
    await stopTimer("activity");

    expect(upsertActivityDay).toHaveBeenCalledTimes(2);
    expect(upsertActivityDay).toHaveBeenNthCalledWith(1, {
      where: {
        activityId_day: {
          activityId: "activity",
          day: new Date("2026-12-14T00:00:00.000Z"),
        },
      },
      create: {
        activityId: "activity",
        day: new Date("2026-12-14T00:00:00.000Z"),
        trackedSeconds: 1_800,
      },
      update: { trackedSeconds: { increment: 1_800 } },
    });
    expect(upsertActivityDay).toHaveBeenNthCalledWith(2, {
      where: {
        activityId_day: {
          activityId: "activity",
          day: new Date("2026-12-14T00:00:00.000Z"),
        },
      },
      create: {
        activityId: "activity",
        day: new Date("2026-12-14T00:00:00.000Z"),
        trackedSeconds: 2_700,
      },
      update: { trackedSeconds: { increment: 2_700 } },
    });
  });

  it("aborts the transaction without retrying when ActivityDay upsert fails", async () => {
    const startedAt = new Date(databaseNow.getTime() - 60_000);
    findUnique.mockResolvedValue({
      id: "activity",
      totalSeconds: 0,
      timerStartedAt: startedAt,
    });
    upsertActivityDay.mockRejectedValue(new Error("daily write failed"));

    await expect(stopTimer("activity")).rejects.toThrow("daily write failed");
    expect(transaction).toHaveBeenCalledTimes(1);
  });

  it("skips ActivityDay writes for sub-second elapsed durations", async () => {
    const startedAt = new Date(databaseNow.getTime() - 500);
    findUnique.mockResolvedValue({
      id: "activity",
      totalSeconds: 100,
      timerStartedAt: startedAt,
    });

    await expect(stopTimer("activity")).resolves.toEqual({
      id: "activity",
      totalSeconds: 100,
      timerStartedAt: null,
    });
    expect(upsertActivityDay).not.toHaveBeenCalled();
  });
});
