import { beforeEach, describe, expect, it, vi } from "vitest";

const { findMany, findFirst, create, update, deleteActivityRecord } = vi.hoisted(() => ({
  findMany: vi.fn(),
  findFirst: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  deleteActivityRecord: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    activity: {
      findMany,
      findFirst,
      create,
      update,
      delete: deleteActivityRecord,
    },
  },
}));
vi.mock("server-only", () => ({}));

import {
  createActivity,
  ActivityNotFoundError,
  deleteActivity,
  DuplicateActivityNameError,
  listActivities,
  updateActivity,
} from "@/lib/tracking/activities";
import {
  createActivitySchema,
  updateActivitySchema,
} from "@/lib/schema/activity";

describe("listActivities", () => {
  beforeEach(() => {
    findMany.mockReset();
    findFirst.mockReset();
    create.mockReset();
    update.mockReset();
    deleteActivityRecord.mockReset();
  });

  it("returns activities ordered by creation time", async () => {
    const activities = [
      {
        id: "activity-1",
        name: "Reading",
        totalSeconds: 0,
        targetSeconds: null,
        timerStartedAt: null,
        createdAt: new Date("2026-12-01T10:00:00.000Z"),
        updatedAt: new Date("2026-12-01T10:00:00.000Z"),
      },
    ];
    findMany.mockResolvedValue(activities);

    await expect(listActivities()).resolves.toEqual(activities);
    expect(findMany).toHaveBeenCalledWith({
      orderBy: { createdAt: "asc" },
      include: {
        days: {
          orderBy: { day: "asc" },
          select: { day: true, trackedSeconds: true },
        },
      },
    });
  });

  it("returns an empty list when there are no activities", async () => {
    findMany.mockResolvedValue([]);

    await expect(listActivities()).resolves.toEqual([]);
  });

  it("propagates database errors to its caller", async () => {
    findMany.mockRejectedValue(new Error("database unavailable"));

    await expect(listActivities()).rejects.toThrow("database unavailable");
  });
});

describe("updateActivity", () => {
  beforeEach(() => {
    findFirst.mockReset().mockResolvedValue(null);
    update.mockReset();
  });

  it("sets the activity name, absolute total, and target", async () => {
    const activity = {
      id: "activity-1",
      name: "Reading",
      totalSeconds: 34_200,
      targetSeconds: 36_000,
    };
    update.mockResolvedValue(activity);
    const input = updateActivitySchema.parse({
      name: " Reading ",
      total: "9:30",
      target: "10",
    });

    await expect(updateActivity("activity-1", input)).resolves.toEqual(activity);
    expect(findFirst).toHaveBeenCalledWith({
      where: {
        name: { equals: "Reading", mode: "insensitive" },
        NOT: { id: "activity-1" },
      },
      select: { id: true },
    });
    expect(update).toHaveBeenCalledWith({
      where: { id: "activity-1" },
      data: {
        name: "Reading",
        totalSeconds: 34_200,
        targetSeconds: 36_000,
      },
    });
  });

  it("allows retaining the same activity name", async () => {
    update.mockResolvedValue({ id: "activity-1" });
    const input = updateActivitySchema.parse({
      name: "Reading",
      total: "0",
    });

    await updateActivity("activity-1", input);

    expect(findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ NOT: { id: "activity-1" } }),
      }),
    );
  });

  it("rejects a case-insensitive name owned by another activity", async () => {
    findFirst.mockResolvedValue({ id: "activity-2" });
    const input = updateActivitySchema.parse({
      name: "reading",
      total: "0",
    });

    await expect(updateActivity("activity-1", input)).rejects.toBeInstanceOf(
      DuplicateActivityNameError,
    );
    expect(update).not.toHaveBeenCalled();
  });

  it("reports an activity that no longer exists", async () => {
    update.mockRejectedValue({ code: "P2025" });
    const input = updateActivitySchema.parse({
      name: "Reading",
      total: "0",
    });

    await expect(updateActivity("missing", input)).rejects.toBeInstanceOf(
      ActivityNotFoundError,
    );
  });
});

describe("deleteActivity", () => {
  beforeEach(() => {
    deleteActivityRecord.mockReset();
  });

  it("deletes the requested activity by id", async () => {
    const deleted = { id: "activity-1", name: "Reading" };
    deleteActivityRecord.mockResolvedValue(deleted);

    await expect(deleteActivity("activity-1")).resolves.toEqual(deleted);
    expect(deleteActivityRecord).toHaveBeenCalledWith({
      where: { id: "activity-1" },
    });
  });

  it("reports an activity that does not exist", async () => {
    deleteActivityRecord.mockRejectedValue({ code: "P2025" });

    await expect(deleteActivity("missing")).rejects.toBeInstanceOf(
      ActivityNotFoundError,
    );
  });
});

describe("createActivity", () => {
  beforeEach(() => {
    findFirst.mockReset().mockResolvedValue(null);
    create.mockReset();
  });

  it("stores the explicit starting total and optional target in seconds", async () => {
    const activity = {
      id: "activity-1",
      name: "Reading",
      totalSeconds: 0,
      targetSeconds: 34_200,
    };
    create.mockResolvedValue(activity);
    const input = createActivitySchema.parse({
      name: "  Reading  ",
      startingTotal: "0",
      target: "9:30",
    });

    await expect(createActivity(input)).resolves.toEqual(activity);
    expect(findFirst).toHaveBeenCalledWith({
      where: { name: { equals: "Reading", mode: "insensitive" } },
      select: { id: true },
    });
    expect(create).toHaveBeenCalledWith({
      data: {
        name: "Reading",
        totalSeconds: 0,
        targetSeconds: 34_200,
      },
    });
  });

  it("stores a missing target as null", async () => {
    create.mockResolvedValue({ id: "activity-1" });
    const input = createActivitySchema.parse({
      name: "Reading",
      startingTotal: "9.5",
    });

    await createActivity(input);

    expect(create).toHaveBeenCalledWith({
      data: {
        name: "Reading",
        totalSeconds: 34_200,
        targetSeconds: null,
      },
    });
  });

  it("rejects names that already exist regardless of case", async () => {
    findFirst.mockResolvedValue({ id: "existing-activity" });
    const input = createActivitySchema.parse({
      name: "reading",
      startingTotal: "0",
    });

    await expect(createActivity(input)).rejects.toBeInstanceOf(
      DuplicateActivityNameError,
    );
    expect(create).not.toHaveBeenCalled();
  });

  it("converts an exact-name unique constraint race to a duplicate-name error", async () => {
    create.mockRejectedValue({ code: "P2002" });
    const input = createActivitySchema.parse({
      name: "Reading",
      startingTotal: "0",
    });

    await expect(createActivity(input)).rejects.toBeInstanceOf(
      DuplicateActivityNameError,
    );
  });

  it("propagates non-uniqueness database errors", async () => {
    create.mockRejectedValue(new Error("database unavailable"));
    const input = createActivitySchema.parse({
      name: "Reading",
      startingTotal: "0",
    });

    await expect(createActivity(input)).rejects.toThrow("database unavailable");
  });
});
