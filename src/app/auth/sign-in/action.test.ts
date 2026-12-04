import { beforeEach, describe, expect, it, vi } from "vitest";

const { signInEmail, redirect } = vi.hoisted(() => ({
  signInEmail: vi.fn(),
  redirect: vi.fn(),
}));

vi.mock("@/lib/auth/server", () => ({
  auth: { signIn: { email: signInEmail } },
}));
vi.mock("next/navigation", () => ({ redirect }));

import { signInWithEmail } from "./action";

describe("signInWithEmail", () => {
  beforeEach(() => {
    signInEmail.mockReset();
    redirect.mockReset();
    redirect.mockImplementation(() => {
      throw new Error("redirected");
    });
  });

  it("uses one generic error for invalid credentials", async () => {
    signInEmail.mockResolvedValue({
      error: { message: "Email does not exist", code: "INVALID_CREDENTIALS" },
    });

    const result = await signInWithEmail(null, new FormData());

    expect(result).toEqual({ error: "invalid_credentials" });
    expect(redirect).not.toHaveBeenCalled();
  });

  it("redirects after valid credentials establish a session", async () => {
    signInEmail.mockResolvedValue({ error: null });
    const formData = new FormData();
    formData.set("email", "owner@example.com");
    formData.set("password", "correct-password");

    await expect(signInWithEmail(null, formData)).rejects.toThrow("redirected");

    expect(signInEmail).toHaveBeenCalledWith({
      email: "owner@example.com",
      password: "correct-password",
    });
    expect(redirect).toHaveBeenCalledWith("/");
  });

  it("does not call Neon Auth when required fields are missing", async () => {
    const result = await signInWithEmail(null, new FormData());

    expect(result).toEqual({ error: "invalid_credentials" });
    expect(signInEmail).not.toHaveBeenCalled();
  });
});
