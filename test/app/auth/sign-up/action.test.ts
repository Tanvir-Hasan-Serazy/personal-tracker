import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  findOwnerClaim,
  claimOwner,
  releaseOwnerClaim,
  signUpEmail,
  redirect,
  requestHeaders,
} = vi.hoisted(() => ({
  findOwnerClaim: vi.fn(),
  claimOwner: vi.fn(),
  releaseOwnerClaim: vi.fn(),
  signUpEmail: vi.fn(),
  redirect: vi.fn(),
  requestHeaders: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    ownerSetupClaim: {
      findUnique: findOwnerClaim,
    },
  },
}));
vi.mock("@/lib/auth/server", () => ({
  auth: { api: { signUpEmail } },
}));
vi.mock("@/lib/auth/claim-owner", () => ({
  claimInitialOwner: claimOwner,
  releaseOwnerClaimIfNoUser: releaseOwnerClaim,
}));
vi.mock("next/navigation", () => ({ redirect }));
vi.mock("next/headers", () => ({ headers: requestHeaders }));

import { signUpWithEmail } from "@/app/auth/sign-up/action";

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
    claimOwner.mockReset();
    releaseOwnerClaim.mockReset();
    signUpEmail.mockReset();
    redirect.mockReset();
    requestHeaders.mockReset();
    findOwnerClaim.mockResolvedValue(null);
    claimOwner.mockResolvedValue(true);
    requestHeaders.mockResolvedValue(new Headers({ cookie: "test-session" }));
    redirect.mockImplementation(() => {
      throw new Error("redirected");
    });
  });

  it("allows registration while the initial owner claim is unused", async () => {
    signUpEmail.mockResolvedValue({ user: { id: "owner-1" } });

    await expect(signUpWithEmail(null, ownerForm())).rejects.toThrow(
      "redirected",
    );

    expect(signUpEmail).toHaveBeenCalledWith({
      headers: expect.any(Headers),
      body: {
        name: "Owner",
        email: "owner@example.com",
        password: "a-secure-password",
      },
    });
    expect(redirect).toHaveBeenCalledWith("/");
    expect(releaseOwnerClaim).not.toHaveBeenCalled();
  });

  it("rejects further registration after the owner claim exists", async () => {
    findOwnerClaim.mockResolvedValue({ id: "OWNER" });

    await expect(signUpWithEmail(null, ownerForm())).resolves.toEqual({
      error: "registration_unavailable",
    });
    expect(claimOwner).not.toHaveBeenCalled();
    expect(signUpEmail).not.toHaveBeenCalled();
  });

  it("recovers the owner slot when signup fails before creating a user", async () => {
    signUpEmail.mockRejectedValue(new Error("auth unavailable"));

    await expect(signUpWithEmail(null, ownerForm())).resolves.toEqual({
      error: "registration_unavailable",
    });
    expect(releaseOwnerClaim).toHaveBeenCalledOnce();
  });

  it("fails closed when the claim check is unavailable", async () => {
    findOwnerClaim.mockRejectedValue(new Error("database unavailable"));

    await expect(signUpWithEmail(null, ownerForm())).resolves.toEqual({
      error: "registration_unavailable",
    });
    expect(releaseOwnerClaim).not.toHaveBeenCalled();
    expect(signUpEmail).not.toHaveBeenCalled();
  });

  it("does not attempt signup if another request claimed the owner slot", async () => {
    findOwnerClaim.mockResolvedValue(null);
    claimOwner.mockResolvedValue(false);

    await expect(signUpWithEmail(null, ownerForm())).resolves.toEqual({
      error: "registration_unavailable",
    });
    expect(signUpEmail).not.toHaveBeenCalled();
  });

  it("allows only one of two concurrent initial signup requests", async () => {
    let claimed = false;
    claimOwner.mockImplementation(async () => {
      if (claimed) return false;
      claimed = true;
      return true;
    });
    signUpEmail.mockResolvedValue({ user: { id: "owner-1" } });

    const results = await Promise.allSettled([
      signUpWithEmail(null, ownerForm()),
      signUpWithEmail(null, ownerForm()),
    ]);

    expect(signUpEmail).toHaveBeenCalledOnce();
    expect(results.filter((result) => result.status === "rejected")).toHaveLength(
      1,
    );
    expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(
      1,
    );
  });

  it("rejects missing or weak credentials without calling Better Auth", async () => {
    const formData = ownerForm();
    formData.set("password", "short");

    await expect(signUpWithEmail(null, formData)).resolves.toEqual({
      error: "registration_unavailable",
    });
    expect(findOwnerClaim).not.toHaveBeenCalled();
    expect(signUpEmail).not.toHaveBeenCalled();
  });

  it("rejects malformed email and overlong fields before claiming the owner slot", async () => {
    const formData = ownerForm();
    formData.set("email", "invalid-email");
    formData.set("name", "x".repeat(101));

    await expect(signUpWithEmail(null, formData)).resolves.toEqual({
      error: "registration_unavailable",
    });
    expect(findOwnerClaim).not.toHaveBeenCalled();
    expect(claimOwner).not.toHaveBeenCalled();
    expect(signUpEmail).not.toHaveBeenCalled();
  });
});
