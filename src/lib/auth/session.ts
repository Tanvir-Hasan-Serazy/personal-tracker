import "server-only";

import { redirect } from "next/navigation";

import { auth } from "@/lib/auth/server";

export async function getSession() {
  try {
    const { data, error } = await auth.getSession();
    if (error) {
      return null;
    }

    return data?.user ? data : null;
  } catch {
    return null;
  }
}

export async function requireSession() {
  const session = await getSession();

  if (!session) {
    redirect("/auth/sign-in");
  }

  return session;
}
