import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  requireSession,
  revalidatePath,
  createActivity,
  updateActivity,
  deleteActivity,
  startTimer,
  stopTimer,
  switchTimer,
  DuplicateActivityNameError,
} = vi.hoisted(() => ({
  requireSession: vi.fn(),
  revalidatePath: vi.fn(),
  createActivity: vi.fn(),
  updateActivity: vi.fn(),
  deleteActivity: vi.fn(),
  startTimer: vi.fn(),
  stopTimer: vi.fn(),
  switchTimer: vi.fn(),
  DuplicateActivityNameError: class DuplicateActivityNameError extends Error {},
}));

vi.mock("@/lib/auth/session", () => ({ requireSession }));
vi.mock("next/cache", () => ({ revalidatePath }));
vi.mock("@/lib/tracking/activities", () => ({
  createActivity,
  updateActivity,
  deleteActivity,
  DuplicateActivityNameError,
  ActivityNotFoundError: class ActivityNotFoundError extends Error {},
}));
vi.mock("@/lib/tracking/timers", () => ({
  startTimer,
  stopTimer,
  switchTimer,
  TimerActivityNotFoundError: class TimerActivityNotFoundError extends Error {},
}));

import {
  createActivityAction,
  deleteActivityAction,
  startTimerAction,
  stopTimerAction,
  switchTimerAction,
  updateActivityAction,
} from "@/app/actions/tracking";

const activityId = "b3f1c271-a94f-4ec8-a8a7-7c42e3391d22";

function formData(fields: Record<string, string>): FormData {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) {
    data.set(key, value);
  }
  return data;
}

const mutations = [
  createActivity,
  updateActivity,
  deleteActivity,
  startTimer,
  stopTimer,
  switchTimer,
];

describe("tracking Server Actions", () => {
  beforeEach(() => {
    requireSession.mockReset().mockResolvedValue({ user: { id: "owner" } });
    revalidatePath.mockReset();
    for (const mutation of mutations) mutation.mockReset().mockResolvedValue({});
  });

  it("requires a session before every activity and timer mutation", async () => {
    const actions = [
      () => createActivityAction(formData({ name: "Reading", startingTotal: "0" })),
      () =>
        updateActivityAction(
          formData({ id: activityId, name: "Reading", total: "0" }),
        ),
      () => deleteActivityAction(formData({ id: activityId })),
      () => startTimerAction(formData({ id: activityId })),
      () => stopTimerAction(formData({ id: activityId })),
      () => switchTimerAction(formData({ id: activityId })),
    ];

    for (const action of actions) {
      requireSession.mockRejectedValueOnce(new Error("redirected"));
      await expect(action()).rejects.toThrow("redirected");
    }

    for (const mutation of mutations) {
      expect(mutation).not.toHaveBeenCalled();
    }
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("validates activity fields before calling the create mutation", async () => {
    const result = await createActivityAction(
      formData({ name: " ", startingTotal: "9:30:15", target: "0" }),
    );

    expect(result).toMatchObject({
      error: "Check the activity details and try again.",
      fieldErrors: expect.objectContaining({
        name: expect.any(Array),
        startingTotal: expect.any(Array),
        target: expect.any(Array),
      }),
    });
    expect(createActivity).not.toHaveBeenCalled();
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("passes normalized create values to the data layer and revalidates the dashboard", async () => {
    const result = await createActivityAction(
      formData({
        name: "  Reading  ",
        startingTotal: "9:30",
        target: "10",
      }),
    );

    expect(result).toEqual({ success: true });
    expect(createActivity).toHaveBeenCalledWith({
      name: "Reading",
      startingTotal: 34_200,
      target: 36_000,
    });
    expect(revalidatePath).toHaveBeenCalledWith("/");
    expect(revalidatePath).toHaveBeenCalledWith("/clock");
  });

  it("does not call the database for an invalid activity ID", async () => {
    const result = await deleteActivityAction(formData({ id: "not-a-uuid" }));

    expect(result).toMatchObject({
      error: "Invalid activity.",
      fieldErrors: { id: expect.any(Array) },
    });
    expect(deleteActivity).not.toHaveBeenCalled();
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("validates update input and calls the update mutation with normalized seconds", async () => {
    const result = await updateActivityAction(
      formData({
        id: activityId,
        name: "Reading",
        total: "9.5",
        target: "",
      }),
    );

    expect(result).toEqual({ success: true });
    expect(updateActivity).toHaveBeenCalledWith(activityId, {
      name: "Reading",
      total: 34_200,
      target: undefined,
    });
    expect(revalidatePath).toHaveBeenCalledWith("/");
    expect(revalidatePath).toHaveBeenCalledWith("/clock");
  });

  it("validates timer IDs and revalidates after successful timer mutations", async () => {
    expect(await startTimerAction(formData({ id: activityId }))).toEqual({
      success: true,
    });
    expect(await stopTimerAction(formData({ id: activityId }))).toEqual({
      success: true,
    });
    expect(await switchTimerAction(formData({ id: activityId }))).toEqual({
      success: true,
    });

    expect(startTimer).toHaveBeenCalledWith(activityId);
    expect(stopTimer).toHaveBeenCalledWith(activityId);
    expect(switchTimer).toHaveBeenCalledWith(activityId);
    expect(revalidatePath).toHaveBeenCalledTimes(6);
    expect(revalidatePath).toHaveBeenNthCalledWith(1, "/");
    expect(revalidatePath).toHaveBeenNthCalledWith(2, "/clock");
    expect(revalidatePath).toHaveBeenNthCalledWith(3, "/");
    expect(revalidatePath).toHaveBeenNthCalledWith(4, "/clock");
    expect(revalidatePath).toHaveBeenNthCalledWith(5, "/");
    expect(revalidatePath).toHaveBeenNthCalledWith(6, "/clock");
  });

  it("returns a safe duplicate-name message instead of exposing database errors", async () => {
    createActivity.mockRejectedValueOnce(
      new DuplicateActivityNameError(),
    );

    const result = await createActivityAction(
      formData({ name: "Reading", startingTotal: "0" }),
    );

    expect(result).toEqual({
      error: "An activity with this name already exists.",
    });
  });
});
