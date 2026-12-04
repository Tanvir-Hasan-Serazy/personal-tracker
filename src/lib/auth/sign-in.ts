import { isAuthError } from "@neon/auth/next";
import { authClient } from "@/lib/auth/client";

export async function signIn(email: string, password: string) {
  try {
    await authClient.signIn.email({ email, password });
    return null;
  } catch (error) {
    if (isAuthError(error) && error.code === "invalid_credentials") {
      return "Wrong email or password.";
    }
    throw error;
  }
}
