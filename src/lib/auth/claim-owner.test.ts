import { beforeEach, describe, expect, it, vi } from "vitest";

const { createClaim } = vi.hoisted(() => ({
  createClaim: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    ownerSetupClaim: {
      create: createClaim,
    },
  },
}));
vi.mock("server-only", () => ({}));

import { claimInitialOwner } from "./claim-owner";

describe("claimInitialOwner", () => {
  beforeEach(() => {
    createClaim.mockReset();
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
});
