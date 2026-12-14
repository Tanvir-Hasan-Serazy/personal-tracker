import { beforeEach, describe, expect, it, vi } from "vitest";

import { BodyPart } from "@/generated/prisma/enums";
import { createDailyLogSchema } from "@/lib/schema/daily-log";

type StoredDailyLog = {
  id: string;
  logDate: Date;
  calories: number;
  bodyParts: BodyPart[];
};

const { rows, findUnique, findMany, upsert } = vi.hoisted(() => {
  const rows: StoredDailyLog[] = [];

  return {
    rows,
    findUnique: vi.fn(async (args: { where: { logDate: Date } }) => {
      const found = rows.find(
        (row) => row.logDate.getTime() === args.where.logDate.getTime(),
      );
      return found ? { ...found } : null;
    }),
    findMany: vi.fn(async (args: { where: { logDate: { in: Date[] } } }) => {
      const targetTimes = new Set(
        args.where.logDate.in.map((date) => date.getTime()),
      );
      return rows
        .filter((row) => targetTimes.has(row.logDate.getTime()))
        .sort((a, b) => b.logDate.getTime() - a.logDate.getTime())
        .map((row) => ({ ...row }));
    }),
    upsert: vi.fn(
      async (args: {
        where: { logDate: Date };
        create: { logDate: Date; calories: number; bodyParts: BodyPart[] };
        update: { calories: number; bodyParts: BodyPart[] };
      }) => {
        const existing = rows.find(
          (row) => row.logDate.getTime() === args.where.logDate.getTime(),
        );
        if (existing) {
          existing.calories = args.update.calories;
          existing.bodyParts = [...args.update.bodyParts];
          return { ...existing };
        }
        const created: StoredDailyLog = {
          id: `log-${rows.length + 1}`,
          logDate: new Date(args.create.logDate.getTime()),
          calories: args.create.calories,
          bodyParts: [...args.create.bodyParts],
        };
        rows.push(created);
        return { ...created };
      },
    ),
  };
});

vi.mock("server-only", () => ({}));
vi.mock("@/lib/prisma", () => ({
  prisma: {
    dailyLog: {
      findUnique,
      findMany,
      upsert,
    },
  },
}));

import {
  getDailyLogByDate,
  listDailyLogsByDateKeys,
  upsertDailyLog,
} from "@/lib/tracking/daily-logs";

describe("daily-log queries and upsert", () => {
  beforeEach(() => {
    rows.length = 0;
    findUnique.mockClear();
    findMany.mockClear();
    upsert.mockClear();
  });

  it("loads a missing date as null", async () => {
    await expect(getDailyLogByDate("2026-12-14")).resolves.toBeNull();
  });

  it("creates a row on first save and updates the same row on second save without duplicates", async () => {
    const schema = createDailyLogSchema("2026-12-14");

    const first = await upsertDailyLog(
      schema.parse({
        date: "2026-12-14",
        calories: "2,150",
        bodyParts: ["Legs", "Glutes", "Legs"],
      }),
    );

    expect(first).toEqual({
      dateKey: "2026-12-14",
      calories: 2150,
      bodyParts: ["Legs", "Glutes"],
    });
    expect(rows).toHaveLength(1);
    expect(rows[0].bodyParts).toEqual([BodyPart.LEGS, BodyPart.GLUTES]);

    const second = await upsertDailyLog(
      schema.parse({
        date: "2026-12-14",
        calories: 1900,
        bodyParts: ["Back", "Cardio"],
      }),
    );

    expect(second).toEqual({
      dateKey: "2026-12-14",
      calories: 1900,
      bodyParts: ["Back", "Cardio"],
    });
    expect(rows).toHaveLength(1);
    await expect(getDailyLogByDate("2026-12-14")).resolves.toEqual({
      dateKey: "2026-12-14",
      calories: 1900,
      bodyParts: ["Back", "Cardio"],
    });
  });

  it("lists matching recent logs in reverse chronological order and skips empty lookups", async () => {
    await expect(listDailyLogsByDateKeys([])).resolves.toEqual([]);
    expect(findMany).not.toHaveBeenCalled();

    const schema = createDailyLogSchema("2026-12-14");
    await upsertDailyLog(
      schema.parse({ date: "2026-12-12", calories: 2000, bodyParts: ["Core"] }),
    );
    await upsertDailyLog(
      schema.parse({
        date: "2026-12-14",
        calories: 2200,
        bodyParts: ["Full Body"],
      }),
    );

    await expect(
      listDailyLogsByDateKeys(["2026-12-14", "2026-12-13", "2026-12-12"]),
    ).resolves.toEqual([
      { dateKey: "2026-12-14", calories: 2200, bodyParts: ["Full Body"] },
      { dateKey: "2026-12-12", calories: 2000, bodyParts: ["Core"] },
    ]);
  });
});
