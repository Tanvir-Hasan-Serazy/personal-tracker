import { beforeEach, describe, expect, it, vi } from "vitest";

const { createClaim, userCount, deleteClaim, transaction } = vi.hoisted(() => ({
  createClaim: vi.fn(),
  userCount: vi.fn(),
  deleteClaim: vi.fn(),
  transaction: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    ownerSetupClaim: {
      create: createClaim,
    },
    $transaction: transaction,
  },
}));
vi.mock("server-only", () => ({}));

import {
  claimInitialOwner,
  releaseOwnerClaimIfNoUser,
} from "@/lib/auth/claim-owner";

describe("claimInitialOwner", () => {
  beforeEach(() => {
    createClaim.mockReset();
    userCount.mockReset();
    deleteClaim.mockReset();
    transaction.mockReset();
    transaction.mockImplementation((callback) =>
      callback({
        user: { count: userCount },
        ownerSetupClaim: { deleteMany: deleteClaim },
      }),
    );
  });

  it("claims the owner slot once and rejects later attempts", async () => {
    createClaim.mockResolvedValueOnce({ id: "OWNER" }).mockRejectedValueOnce({
      code: "P2002",
    });

    await expect(claimInitialOwner()).resolves.toBe(true);
    await expect(claimInitialOwner()).resolves.toBe(false);
    expect(createClaim).toHaveBeenCalledTimes(2);
    expect(createClaim).toHaveBeenCalledWith({ data: { id: "OWNER" } });
  });

  it("allows at most one winner for concurrent attempts", async () => {
    let claimed = false;
    createClaim.mockImplementation(async () => {
      if (claimed) {
        throw { code: "P2002" };
      }
      claimed = true;
      return { id: "OWNER" };
    });

    const results = await Promise.all(
      Array.from({ length: 20 }, () => claimInitialOwner()),
    );

    expect(results.filter(Boolean)).toHaveLength(1);
    expect(results.filter((result) => !result)).toHaveLength(19);
  });

  it("propagates database failures instead of allowing setup", async () => {
    createClaim.mockRejectedValue(new Error("database unavailable"));

    await expect(claimInitialOwner()).rejects.toThrow("database unavailable");
  });

  it("releases the reservation after a failed create when no user exists", async () => {
    userCount.mockResolvedValue(0);

    await releaseOwnerClaimIfNoUser();

    expect(deleteClaim).toHaveBeenCalledWith({ where: { id: "OWNER" } });
  });

  it("keeps the reservation when an auth user already exists", async () => {
    userCount.mockResolvedValue(1);

    await releaseOwnerClaimIfNoUser();

    expect(deleteClaim).not.toHaveBeenCalled();
  });

  it("keeps the reservation if recovery cannot verify the auth-user count", async () => {
    transaction.mockRejectedValue(new Error("database unavailable"));

    await expect(releaseOwnerClaimIfNoUser()).resolves.toBeUndefined();
    expect(deleteClaim).not.toHaveBeenCalled();
  });
});
