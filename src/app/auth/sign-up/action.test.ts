import { beforeEach, describe, expect, it, vi } from "vitest";

const { findOwnerClaim, signUpEmail, redirect } = vi.hoisted(() => ({
  findOwnerClaim: vi.fn(),
  signUpEmail: vi.fn(),
  redirect: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    ownerSetupClaim: {
      findUnique: findOwnerClaim,
    },
  },
}));
vi.mock("@/lib/auth/server", () => ({
  auth: { signUp: { email: signUpEmail } },
}));
vi.mock("next/navigation", () => ({ redirect }));

import { signUpWithEmail } from "./action";

function ownerForm() {
  const formData = new FormData();
  formData.set("name", "Owner");
  formData.set("email", "owner@example.com");
  formData.set("password", "a-secure-password");
  return formData;
}

describe("signUpWithEmail", () => {
  beforeEach(() => {
    findOwnerClaim.mockReset();
    signUpEmail.mockReset();
    redirect.mockReset();
    redirect.mockImplementation(() => {
      throw new Error("redirected");
    });
  });

  it("allows registration while the initial owner claim is unused", async () => {
    findOwnerClaim.mockResolvedValue(null);
    signUpEmail.mockResolvedValue({ error: null });

    await expect(signUpWithEmail(null, ownerForm())).rejects.toThrow(
      "redirected",
    );

    expect(signUpEmail).toHaveBeenCalledWith({
      name: "Owner",
      email: "owner@example.com",
      password: "a-secure-password",
    });
    expect(redirect).toHaveBeenCalledWith("/");
  });

  it("rejects further registration after the owner claim exists", async () => {
    findOwnerClaim.mockResolvedValue({ id: "OWNER" });

    await expect(signUpWithEmail(null, ownerForm())).resolves.toEqual({
      error: "registration_unavailable",
    });
    expect(signUpEmail).not.toHaveBeenCalled();
  });

  it("fails closed when the claim check is unavailable", async () => {
    findOwnerClaim.mockRejectedValue(new Error("database unavailable"));

    await expect(signUpWithEmail(null, ownerForm())).resolves.toEqual({
      error: "registration_unavailable",
    });
    expect(signUpEmail).not.toHaveBeenCalled();
  });

  it("rejects missing or weak credentials without calling Neon Auth", async () => {
    const formData = ownerForm();
    formData.set("password", "short");

    await expect(signUpWithEmail(null, formData)).resolves.toEqual({
      error: "registration_unavailable",
    });
    expect(findOwnerClaim).not.toHaveBeenCalled();
    expect(signUpEmail).not.toHaveBeenCalled();
  });
});
