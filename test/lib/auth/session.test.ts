import { beforeEach, describe, expect, it, vi } from "vitest";

const { getSessionFromAuth, redirect } = vi.hoisted(() => ({
  getSessionFromAuth: vi.fn(),
  redirect: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth/server", () => ({
  auth: { api: { getSession: getSessionFromAuth } },
}));
vi.mock("next/navigation", () => ({ redirect }));
vi.mock("next/headers", () => ({
  headers: vi.fn().mockResolvedValue(new Headers({ cookie: "test-cookie" })),
}));

import { getSession, requireSession } from "@/lib/auth/session";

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

  it("returns the authenticated Better Auth session", async () => {
    getSessionFromAuth.mockResolvedValue(ownerSession);

    await expect(getSession()).resolves.toEqual(ownerSession);
  });

  it("returns null when no user is signed in", async () => {
    getSessionFromAuth.mockResolvedValue(null);

    await expect(getSession()).resolves.toBeNull();
  });

  it("redirects a protected request with no session to sign in", async () => {
    getSessionFromAuth.mockResolvedValue(null);

    await expect(requireSession()).rejects.toThrow("redirected");
    expect(redirect).toHaveBeenCalledWith("/auth/sign-in");
  });

  it("allows a protected request with a valid session", async () => {
    getSessionFromAuth.mockResolvedValue(ownerSession);

    await expect(requireSession()).resolves.toEqual(ownerSession);
    expect(redirect).not.toHaveBeenCalled();
  });

  it("fails closed before action work when called without the UI", async () => {
    getSessionFromAuth.mockResolvedValue(null);
    const mutateTracker = vi.fn();
    const directAction = async () => {
      await requireSession();
      mutateTracker();
    };

    await expect(directAction()).rejects.toThrow("redirected");
    expect(mutateTracker).not.toHaveBeenCalled();
  });

  it("propagates session verification errors instead of treating them as anonymous", async () => {
    getSessionFromAuth.mockRejectedValue(
      new Error("private upstream detail"),
    );

    await expect(getSession()).rejects.toThrow("private upstream detail");
  });

  it("does not redirect to sign in when session verification fails", async () => {
    getSessionFromAuth.mockRejectedValue(
      new Error("private upstream detail"),
    );

    await expect(requireSession()).rejects.toThrow("private upstream detail");
    expect(redirect).not.toHaveBeenCalled();
  });
});
