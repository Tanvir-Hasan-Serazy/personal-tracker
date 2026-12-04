"use server";

import { redirect } from "next/navigation";

import { auth } from "@/lib/auth/server";

export async function signOut() {
  try {
    const { error } = await auth.signOut();
    if (error) {
      return { error: "We couldn’t sign you out. Please try again." };
    }
  } catch {
    return { error: "We couldn’t sign you out. Please try again." };
  }

  redirect("/auth/sign-in");
}
