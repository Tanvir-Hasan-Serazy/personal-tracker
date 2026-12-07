import "server-only";

import { redirect } from "next/navigation";

import { auth } from "@/lib/auth/server";

export async function getSession() {
  const { data, error } = await auth.getSession();

  if (error) {
    throw new Error("Unable to verify the current session.");
  }

  return data?.user ? data : null;
}

export async function requireSession() {
  const session = await getSession();

  if (!session) {
    redirect("/auth/sign-in");
  }

  return session;
}
