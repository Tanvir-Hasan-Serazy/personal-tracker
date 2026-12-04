import { beforeEach, describe, expect, it, vi } from "vitest";

const { signOut, redirect } = vi.hoisted(() => ({
  signOut: vi.fn(),
  redirect: vi.fn(),
}));

vi.mock("@/lib/auth/server", () => ({
  auth: { signOut },
}));
vi.mock("next/navigation", () => ({ redirect }));

import { signOut as signOutAction } from "./action";

describe("signOut action", () => {
  beforeEach(() => {
    signOut.mockReset();
    redirect.mockReset();
    redirect.mockImplementation(() => {
      throw new Error("redirected");
    });
  });

  it("invalidates the session and returns to sign in", async () => {
    signOut.mockResolvedValue({ error: null });

    await expect(signOutAction()).rejects.toThrow("redirected");

    expect(signOut).toHaveBeenCalledOnce();
    expect(redirect).toHaveBeenCalledWith("/auth/sign-in");
  });

  it("shows a generic error if the session cannot be cleared", async () => {
    signOut.mockResolvedValue({ error: { message: "internal details" } });

    await expect(signOutAction()).resolves.toEqual({
      error: "We couldn’t sign you out. Please try again.",
    });
    expect(redirect).not.toHaveBeenCalled();
  });

  it("does not expose unexpected sign-out errors", async () => {
    signOut.mockRejectedValue(new Error("internal details"));

    await expect(signOutAction()).resolves.toEqual({
      error: "We couldn’t sign you out. Please try again.",
    });
  });
});
