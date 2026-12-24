import { beforeEach, describe, expect, it, vi } from "vitest";

const { signInEmail, redirect } = vi.hoisted(() => ({
  signInEmail: vi.fn(),
  redirect: vi.fn(),
}));

vi.mock("@/lib/auth/server", () => ({
  auth: { api: { signInEmail } },
}));
vi.mock("next/navigation", () => ({ redirect }));
vi.mock("next/headers", () => ({
  headers: vi.fn().mockResolvedValue(new Headers({ cookie: "test-cookie" })),
}));

import { signInWithEmail } from "@/app/auth/sign-in/action";

describe("signInWithEmail", () => {
  beforeEach(() => {
    signInEmail.mockReset();
    redirect.mockReset();
    redirect.mockImplementation(() => {
      throw new Error("redirected");
    });
  });

  it("uses one generic error for invalid credentials", async () => {
    signInEmail.mockRejectedValue(
      new Error("Email does not exist"),
    );

    const result = await signInWithEmail(null, new FormData());

    expect(result).toEqual({ error: "invalid_credentials" });
    expect(redirect).not.toHaveBeenCalled();
  });

  it("redirects after valid credentials establish a session", async () => {
    signInEmail.mockResolvedValue({ user: { id: "owner-1" } });
    const formData = new FormData();
    formData.set("email", "owner@example.com");
    formData.set("password", "correct-password");

    await expect(signInWithEmail(null, formData)).rejects.toThrow("redirected");

    expect(signInEmail).toHaveBeenCalledWith({
      headers: expect.any(Headers),
      body: {
        email: "owner@example.com",
        password: "correct-password",
      },
    });
    expect(redirect).toHaveBeenCalledWith("/");
  });

  it("does not call Better Auth when required fields are missing", async () => {
    const result = await signInWithEmail(null, new FormData());

    expect(result).toEqual({ error: "invalid_credentials" });
    expect(signInEmail).not.toHaveBeenCalled();
  });

  it("rejects malformed email and oversized credentials before Better Auth", async () => {
    const formData = new FormData();
    formData.set("email", "not-an-email");
    formData.set("password", "x".repeat(129));

    const result = await signInWithEmail(null, formData);

    expect(result).toEqual({ error: "invalid_credentials" });
    expect(signInEmail).not.toHaveBeenCalled();
  });
});
