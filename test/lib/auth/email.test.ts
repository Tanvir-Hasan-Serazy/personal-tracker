import { afterEach, describe, expect, it, vi } from "vitest";

const { createTransport, sendMail } = vi.hoisted(() => ({
  createTransport: vi.fn(),
  sendMail: vi.fn(),
}));

vi.mock("nodemailer", () => ({
  default: { createTransport },
}));

import { sendPasswordResetEmail } from "@/lib/auth/email";

describe("sendPasswordResetEmail", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.clearAllMocks();
  });

  function configureGmail() {
    vi.stubEnv("GMAIL_USER", "owner@gmail.com");
    vi.stubEnv("GMAIL_APP_PASSWORD", "abcd efgh ijkl mnop");
    vi.stubEnv("AUTH_EMAIL_FROM", "Personal Tracker <owner@gmail.com>");
    sendMail.mockResolvedValue({ messageId: "message-1" });
    createTransport.mockReturnValue({ sendMail });
  }

  it("sends a reset email through Gmail SMTP using the app password", async () => {
    configureGmail();

    await sendPasswordResetEmail({
      user: { email: "owner@gmail.com", name: "Owner" },
      url: "http://localhost:3000/auth/reset-password?token=test",
    });

    expect(createTransport).toHaveBeenCalledWith({
      host: "smtp.gmail.com",
      port: 465,
      secure: true,
      auth: { user: "owner@gmail.com", pass: "abcdefghijklmnop" },
    });
    expect(sendMail).toHaveBeenCalledWith(
      expect.objectContaining({
        from: "Personal Tracker <owner@gmail.com>",
        to: "owner@gmail.com",
        subject: "Reset your Personal Tracker password",
      }),
    );
  });

  it("requires the sender to match the authenticated Gmail account", async () => {
    configureGmail();
    vi.stubEnv("AUTH_EMAIL_FROM", "Personal Tracker <someone-else@gmail.com>");

    await expect(
      sendPasswordResetEmail({
        user: { email: "owner@gmail.com", name: "Owner" },
        url: "http://localhost:3000/auth/reset-password?token=test",
      }),
    ).rejects.toThrow("AUTH_EMAIL_FROM must match GMAIL_USER for Gmail SMTP.");
    expect(sendMail).not.toHaveBeenCalled();
  });

  it("requires Gmail credentials", async () => {
    vi.stubEnv("GMAIL_USER", "");
    vi.stubEnv("GMAIL_APP_PASSWORD", "");
    vi.stubEnv("AUTH_EMAIL_FROM", "");

    await expect(
      sendPasswordResetEmail({
        user: { email: "owner@gmail.com", name: "Owner" },
        url: "http://localhost:3000/auth/reset-password?token=test",
      }),
    ).rejects.toThrow("Password reset email is not configured.");
  });
});
