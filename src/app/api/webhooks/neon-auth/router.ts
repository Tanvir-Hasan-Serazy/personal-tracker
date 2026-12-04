import { NextResponse } from "next/server";

import { claimInitialOwner } from "@/lib/auth/claim-owner";
import { verifyNeonWebhook } from "@/lib/auth/verify-neon-webhook";

export async function POST(request: Request) {
  try {
    const rawBody = await request.text();

    const payload = await verifyNeonWebhook(rawBody, request.headers);

    const eventType = request.headers.get("neon-better-auth-event-type");

    if (eventType !== "user.before_create") {
      return NextResponse.json({ received: true });
    }

    const claimed = await claimInitialOwner();

    if (claimed) {
      return NextResponse.json({ allowed: true });
    }

    return NextResponse.json({
      allowed: false,
      error_message: "Owner setup is already complete.",
      error_code: "OWNER_ALREADY_EXISTS",
    });
  } catch {
    return NextResponse.json({
      allowed: false,
      error_message: "Unable to validate owner setup.",
      error_code: "OWNER_SETUP_UNAVAILABLE",
    });
  }
}
