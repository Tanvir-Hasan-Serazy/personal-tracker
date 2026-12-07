import { afterEach, describe, expect, it, vi } from "vitest";

import { sendPasswordResetEmail } from "./email";

describe("sendPasswordResetEmail", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("sends a reset email through Resend", async () => {
    vi.stubEnv("RESEND_API_KEY", "test-api-key");
    vi.stubEnv("AUTH_EMAIL_FROM", "Personal Tracker <no-reply@example.com>");
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    await sendPasswordResetEmail({
      user: { email: "owner@example.com", name: "Owner" },
      url: "http://localhost:3000/auth/reset-password?token=test",
    });

    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.resend.com/emails",
      expect.objectContaining({
        method: "POST",
        headers: expect.objectContaining({
          Authorization: "Bearer test-api-key",
        }),
        body: expect.stringContaining("owner@example.com"),
      }),
    );
  });

  it("fails safely when the provider rejects delivery", async () => {
    vi.stubEnv("RESEND_API_KEY", "test-api-key");
    vi.stubEnv("AUTH_EMAIL_FROM", "no-reply@example.com");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 503 })));

    await expect(
      sendPasswordResetEmail({
        user: { email: "owner@example.com", name: "Owner" },
        url: "http://localhost:3000/auth/reset-password?token=test",
      }),
    ).rejects.toThrow("Password reset email delivery failed (503).");
  });

  it("requires server-side provider configuration", async () => {
    vi.stubEnv("RESEND_API_KEY", "");
    vi.stubEnv("AUTH_EMAIL_FROM", "");

    await expect(
      sendPasswordResetEmail({
        user: { email: "owner@example.com", name: "Owner" },
        url: "http://localhost:3000/auth/reset-password?token=test",
      }),
    ).rejects.toThrow("Password reset email is not configured.");
  });
});
