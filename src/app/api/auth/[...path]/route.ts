import { toNextJsHandler } from "better-auth/next-js";

import { auth } from "@/lib/auth/server";

const handlers = toNextJsHandler(auth);

export const GET = handlers.GET;

export async function POST(request: Request) {
  const pathname = new URL(request.url).pathname.replace(/\/+$/, "");

  if (pathname.endsWith("/sign-up/email")) {
    return Response.json(
      {
        error: "OWNER_SETUP_ONLY",
        message: "Registration is only available through owner setup.",
      },
      { status: 403 },
    );
  }

  return handlers.POST(request);
}
