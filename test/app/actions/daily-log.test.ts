import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { requireSession, revalidatePath, upsertDailyLog } = vi.hoisted(() => ({
  requireSession: vi.fn(),
  revalidatePath: vi.fn(),
  upsertDailyLog: vi.fn(),
}));

vi.mock("@/lib/auth/session", () => ({ requireSession }));
vi.mock("next/cache", () => ({ revalidatePath }));
vi.mock("@/lib/tracking/daily-logs", () => ({ upsertDailyLog }));

import { saveDailyLogAction } from "@/app/actions/daily-log";

function dailyLogFormData(fields: {
  date?: string;
  calories?: string;
  bodyParts?: string[];
}): FormData {
  const data = new FormData();
  if (fields.date !== undefined) data.set("date", fields.date);
  if (fields.calories !== undefined) data.set("calories", fields.calories);
  for (const part of fields.bodyParts ?? []) {
    data.append("bodyParts", part);
  }
  return data;
}

describe("saveDailyLogAction", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-14T12:00:00.000Z"));
    vi.stubEnv("APP_TIMEZONE", "UTC");
    requireSession.mockReset().mockResolvedValue({ user: { id: "owner" } });
    revalidatePath.mockReset();
    upsertDailyLog.mockReset().mockResolvedValue({});
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
  });

  it("rejects anonymous saves before validating or writing to the database", async () => {
    requireSession.mockRejectedValueOnce(new Error("redirected"));

    await expect(
      saveDailyLogAction(
        dailyLogFormData({
          date: "2026-12-14",
          calories: "2150",
          bodyParts: ["Legs"],
        }),
      ),
    ).rejects.toThrow("redirected");

    expect(upsertDailyLog).not.toHaveBeenCalled();
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("rejects future dates and invalid calories without calling the database", async () => {
    const result = await saveDailyLogAction(
      dailyLogFormData({
        date: "2026-12-15",
        calories: "100,001",
        bodyParts: ["Legs"],
      }),
    );

    expect(result).toMatchObject({
      error: "Check the daily check-in details and try again.",
      fieldErrors: expect.objectContaining({
        date: expect.any(Array),
        calories: expect.any(Array),
      }),
    });
    expect(upsertDailyLog).not.toHaveBeenCalled();
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("validates, deduplicates body parts, upserts, and revalidates the dashboard", async () => {
    const result = await saveDailyLogAction(
      dailyLogFormData({
        date: "2026-12-14",
        calories: "2,150",
        bodyParts: ["Legs", "Back", "Legs", "Glutes"],
      }),
    );

    expect(result).toEqual({ success: true });
    expect(upsertDailyLog).toHaveBeenCalledWith({
      date: "2026-12-14",
      calories: 2150,
      bodyParts: ["Legs", "Back", "Glutes"],
    });
    expect(revalidatePath).toHaveBeenCalledWith("/");
  });

  it("allows saving with zero body parts selected", async () => {
    const result = await saveDailyLogAction(
      dailyLogFormData({
        date: "2026-12-14",
        calories: "0",
      }),
    );

    expect(result).toEqual({ success: true });
    expect(upsertDailyLog).toHaveBeenCalledWith({
      date: "2026-12-14",
      calories: 0,
      bodyParts: [],
    });
    expect(revalidatePath).toHaveBeenCalledWith("/");
  });

  it("returns a safe error message when persistence fails", async () => {
    upsertDailyLog.mockRejectedValueOnce(new Error("raw postgres error"));

    const result = await saveDailyLogAction(
      dailyLogFormData({
        date: "2026-12-14",
        calories: "2000",
      }),
    );

    expect(result).toEqual({
      error: "Could not save your daily check-in. Please try again.",
    });
    expect(revalidatePath).not.toHaveBeenCalled();
  });
});
