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
