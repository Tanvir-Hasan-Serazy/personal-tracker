"use server";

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
    const { error } = await auth.signIn.email({ email, password });
    if (error) {
      return { error: "invalid_credentials" };
    }
  } catch {
    return { error: "invalid_credentials" };
  }

  redirect("/");
}
