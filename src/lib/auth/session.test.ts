import { beforeEach, describe, expect, it, vi } from "vitest";

const { getSessionFromAuth, redirect } = vi.hoisted(() => ({
  getSessionFromAuth: vi.fn(),
  redirect: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth/server", () => ({
  auth: { getSession: getSessionFromAuth },
}));
vi.mock("next/navigation", () => ({ redirect }));

import { getSession, requireSession } from "./session";

const ownerSession = {
  session: { id: "session-1" },
  user: { id: "owner-1", email: "owner@example.com" },
};

describe("server-side session helpers", () => {
  beforeEach(() => {
    getSessionFromAuth.mockReset();
    redirect.mockReset();
    redirect.mockImplementation(() => {
      throw new Error("redirected");
    });
  });

  it("returns the authenticated Neon session", async () => {
    getSessionFromAuth.mockResolvedValue({ data: ownerSession, error: null });

    await expect(getSession()).resolves.toEqual(ownerSession);
  });

  it("returns null when no user is signed in", async () => {
    getSessionFromAuth.mockResolvedValue({
      data: { session: null, user: null },
      error: null,
    });

    await expect(getSession()).resolves.toBeNull();
  });

  it("redirects a protected request with no session to sign in", async () => {
    getSessionFromAuth.mockResolvedValue({
      data: { session: null, user: null },
      error: null,
    });

    await expect(requireSession()).rejects.toThrow("redirected");
    expect(redirect).toHaveBeenCalledWith("/auth/sign-in");
  });

  it("allows a protected request with a valid session", async () => {
    getSessionFromAuth.mockResolvedValue({ data: ownerSession, error: null });

    await expect(requireSession()).resolves.toEqual(ownerSession);
    expect(redirect).not.toHaveBeenCalled();
  });

  it("fails closed before action work when called without the UI", async () => {
    getSessionFromAuth.mockResolvedValue({
      data: { session: null, user: null },
      error: null,
    });
    const mutateTracker = vi.fn();
    const directAction = async () => {
      await requireSession();
      mutateTracker();
    };

    await expect(directAction()).rejects.toThrow("redirected");
    expect(mutateTracker).not.toHaveBeenCalled();
  });

  it("does not mistake session verification errors for an anonymous session", async () => {
    getSessionFromAuth.mockResolvedValue({
      data: null,
      error: { message: "private upstream detail" },
    });

    await expect(getSession()).rejects.toThrow(
      "Unable to verify the current session.",
    );
    await expect(getSession()).rejects.not.toThrow("private upstream detail");
  });
});
