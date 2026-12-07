"use server";

import { headers } from "next/headers";
import { auth } from "@/lib/auth/server";
import { redirect } from "next/navigation";

export async function signInWithEmail(
  _prevState: { error: string } | null,
  formData: FormData,
) {
  const email = formData.get("email");
  const password = formData.get("password");

  if (typeof email !== "string" || typeof password !== "string") {
    return { error: "invalid_credentials" };
  }

  try {
    await auth.api.signInEmail({
      headers: await headers(),
      body: { email, password },
    });
  } catch {
    return { error: "invalid_credentials" };
  }

  redirect("/");
}
