import { beforeEach, describe, expect, it, vi } from "vitest";

const { transaction, findUnique, findFirst, updateMany, queryRaw } = vi.hoisted(
  () => ({
    transaction: vi.fn(),
    findUnique: vi.fn(),
    findFirst: vi.fn(),
    updateMany: vi.fn(),
    queryRaw: vi.fn(),
  }),
);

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
    transaction.mockReset();
    findUnique.mockReset();
    findFirst.mockReset();
    updateMany.mockReset().mockResolvedValue({ count: 1 });
    queryRaw.mockReset().mockResolvedValue([{ now: databaseNow }]);

    transaction.mockImplementation(
      async (
        callback: (tx: {
          activity: {
            findUnique: typeof findUnique;
            findFirst: typeof findFirst;
            updateMany: typeof updateMany;
          };
          $queryRaw: typeof queryRaw;
        }) => unknown,
      ) =>
        callback({
          activity: { findUnique, findFirst, updateMany },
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
  });
});
