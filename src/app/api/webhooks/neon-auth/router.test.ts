import { beforeEach, describe, expect, it, vi } from "vitest";

const { claimInitialOwner, verifyNeonWebhook } = vi.hoisted(() => ({
  claimInitialOwner: vi.fn(),
  verifyNeonWebhook: vi.fn(),
}));

vi.mock("@/lib/auth/claim-owner", () => ({ claimInitialOwner }));
vi.mock("@/lib/auth/verify-neon-webhook", () => ({ verifyNeonWebhook }));

import { POST } from "./route";

describe("Neon auth webhook", () => {
  beforeEach(() => {
    claimInitialOwner.mockReset();
    verifyNeonWebhook.mockReset();
  });

  it("allows the first verified user.before_create event", async () => {
    verifyNeonWebhook.mockResolvedValue({ user: { id: "user-1" } });
    claimInitialOwner.mockResolvedValue(true);

    const response = await POST(
      new Request("http://localhost/api/webhooks/neon-auth", {
        method: "POST",
        body: "{}",
        headers: { "neon-better-auth-event-type": "user.before_create" },
      }),
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ allowed: true });
    expect(claimInitialOwner).toHaveBeenCalledOnce();
  });

  it("rejects later user creation events", async () => {
    verifyNeonWebhook.mockResolvedValue({});
    claimInitialOwner.mockResolvedValue(false);

    const response = await POST(
      new Request("http://localhost/api/webhooks/neon-auth", {
        method: "POST",
        body: "{}",
        headers: { "neon-better-auth-event-type": "user.before_create" },
      }),
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      allowed: false,
      error_code: "OWNER_ALREADY_EXISTS",
    });
  });

  it("fails closed when signature verification fails", async () => {
    verifyNeonWebhook.mockRejectedValue(new Error("invalid signature"));

    const response = await POST(
      new Request("http://localhost/api/webhooks/neon-auth", {
        method: "POST",
        body: "{}",
        headers: { "neon-better-auth-event-type": "user.before_create" },
      }),
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      allowed: false,
      error_code: "OWNER_SETUP_UNAVAILABLE",
    });
    expect(claimInitialOwner).not.toHaveBeenCalled();
  });

  it("does not claim the owner slot for unrelated verified events", async () => {
    verifyNeonWebhook.mockResolvedValue({});

    const response = await POST(
      new Request("http://localhost/api/webhooks/neon-auth", {
        method: "POST",
        body: "{}",
        headers: { "neon-better-auth-event-type": "user.created" },
      }),
    );

    expect(await response.json()).toEqual({ received: true });
    expect(claimInitialOwner).not.toHaveBeenCalled();
  });
});
