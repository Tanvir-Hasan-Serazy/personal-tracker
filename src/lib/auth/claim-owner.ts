import "server-only";

import { prisma } from "@/lib/prisma";

export async function claimInitialOwner(): Promise<boolean> {
  try {
    await prisma.ownerSetupClaim.create({
      data: { id: "OWNER" },
    });

    return true;
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "P2002"
    ) {
      return false;
    }

    throw error;
  }
}

export async function releaseOwnerClaimIfNoUser(): Promise<void> {
  try {
    await prisma.$transaction(async (transaction) => {
      const userCount = await transaction.user.count();

      if (userCount === 0) {
        await transaction.ownerSetupClaim.deleteMany({
          where: { id: "OWNER" },
        });
      }
    });
  } catch {
    // If recovery cannot be verified, keep the claim closed rather than risk
    // creating a second owner.
  }
}
