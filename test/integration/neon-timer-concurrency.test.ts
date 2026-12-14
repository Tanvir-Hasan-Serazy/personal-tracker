import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const disposableBranchConfirmed =
  process.env.NEON_TEST_CONFIRM_DISPOSABLE_BRANCH ===
  "I confirm this is a disposable Neon branch";
const databaseUrl = process.env.NEON_TEST_DATABASE_URL;
const integrationTestEnabled = Boolean(databaseUrl && disposableBranchConfirmed);

describe("Neon timer concurrency (opt-in)", () => {
  it.skipIf(!integrationTestEnabled)(
    "leaves at most one activity running after concurrent starts",
    async () => {
      // Use a dedicated URL so this test never silently targets the app's normal database.
      process.env.DATABASE_URL = databaseUrl;

      const { prisma } = await import("@/lib/prisma");
      const { startTimer } = await import("@/lib/tracking/timers");
      const fixtureIds: string[] = [];

      try {
        const existingRunningCount = await prisma.activity.count({
          where: { timerStartedAt: { not: null } },
        });
        if (existingRunningCount !== 0) {
          throw new Error(
            "The disposable branch must have no running activities before this test.",
          );
        }

        for (let index = 0; index < 5; index += 1) {
          const fixture = await prisma.activity.create({
            data: {
              name: `neon-concurrency-test-${crypto.randomUUID()}-${index}`,
              totalSeconds: 0,
            },
            select: { id: true },
          });
          fixtureIds.push(fixture.id);
        }

        const startResults = await Promise.allSettled(
          fixtureIds.map((id) => startTimer(id)),
        );
        const failures = startResults.filter(
          (result) => result.status === "rejected",
        );
        expect(failures).toHaveLength(0);

        const runningCount = await prisma.activity.count({
          where: { timerStartedAt: { not: null } },
        });
        expect(runningCount).toBeLessThanOrEqual(1);
      } finally {
        if (fixtureIds.length > 0) {
          await prisma.activity.deleteMany({
            where: { id: { in: fixtureIds } },
          });
        }
        await prisma.$disconnect();
      }
    },
    30_000,
  );
});
