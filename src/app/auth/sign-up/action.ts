"use server";

import { redirect } from "next/navigation";
import { headers } from "next/headers";

import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth/server";
import {
  claimInitialOwner,
  releaseOwnerClaimIfNoUser,
} from "@/lib/auth/claim-owner";

const GENERIC_SETUP_ERROR = "registration_unavailable";

export async function signUpWithEmail(
  _prevState: { error: string } | null,
  formData: FormData,
) {
  const name = formData.get("name");
  const email = formData.get("email");
  const password = formData.get("password");

  if (
    typeof name !== "string" ||
    !name.trim() ||
    typeof email !== "string" ||
    !email.trim() ||
    typeof password !== "string" ||
    password.length < 8
  ) {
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
      body: {
        name: name.trim(),
        email: email.trim(),
        password,
      },
    });
  } catch {
    if (reservedOwnerSlot) {
      await releaseOwnerClaimIfNoUser();
    }
    return { error: GENERIC_SETUP_ERROR };
  }

  redirect("/");
}
