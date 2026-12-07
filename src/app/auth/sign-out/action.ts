"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { auth } from "@/lib/auth/server";

export async function signOut() {
  try {
    await auth.api.signOut({ headers: await headers() });
  } catch {
    return { error: "We couldn’t sign you out. Please try again." };
  }

  redirect("/auth/sign-in");
}
