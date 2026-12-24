"use server";

import { redirect } from "next/navigation";
import { headers } from "next/headers";

import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth/server";
import { signUpSchema } from "@/lib/schema/auth";
import {
  claimInitialOwner,
  releaseOwnerClaimIfNoUser,
} from "@/lib/auth/claim-owner";

const GENERIC_SETUP_ERROR = "registration_unavailable";

export async function signUpWithEmail(
  _prevState: { error: string } | null,
  formData: FormData,
) {
  const parsed = signUpSchema.safeParse({
    name: formData.get("name"),
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) {
    return { error: GENERIC_SETUP_ERROR };
  }

  let reservedOwnerSlot = false;

  try {
    const claim = await prisma.ownerSetupClaim.findUnique({
      where: { id: "OWNER" },
      select: { id: true },
    });

    if (claim) {
      return { error: GENERIC_SETUP_ERROR };
    }

    if (!(await claimInitialOwner())) {
      return { error: GENERIC_SETUP_ERROR };
    }
    reservedOwnerSlot = true;

    await auth.api.signUpEmail({
      headers: await headers(),
      body: parsed.data,
    });
  } catch {
    if (reservedOwnerSlot) {
      await releaseOwnerClaimIfNoUser();
    }
    return { error: GENERIC_SETUP_ERROR };
  }

  redirect("/");
}
