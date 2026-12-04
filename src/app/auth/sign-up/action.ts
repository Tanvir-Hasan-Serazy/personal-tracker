"use server";

import { redirect } from "next/navigation";

import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth/server";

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

  try {
    const claim = await prisma.ownerSetupClaim.findUnique({
      where: { id: "OWNER" },
      select: { id: true },
    });

    if (claim) {
      return { error: GENERIC_SETUP_ERROR };
    }

    const { error } = await auth.signUp.email({
      name: name.trim(),
      email: email.trim(),
      password,
    });

    if (error) {
      return { error: GENERIC_SETUP_ERROR };
    }
  } catch {
    return { error: GENERIC_SETUP_ERROR };
  }

  redirect("/");
}
