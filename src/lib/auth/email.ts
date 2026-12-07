import nodemailer from "nodemailer";

type PasswordResetEmail = {
  user: { email: string; name: string };
  url: string;
};

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => {
    const entities: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };

    return entities[character];
  });
}

export async function sendPasswordResetEmail({
  user,
  url,
}: PasswordResetEmail) {
  const gmailUser = process.env.GMAIL_USER;
  const appPassword = process.env.GMAIL_APP_PASSWORD;
  const from = process.env.AUTH_EMAIL_FROM?.trim() || gmailUser;

  if (!gmailUser || !appPassword || !from) {
    throw new Error("Password reset email is not configured.");
  }

  const fromAddress = /<([^>]+)>/.exec(from)?.[1] ?? from;
  if (fromAddress.toLowerCase() !== gmailUser.toLowerCase()) {
    throw new Error("AUTH_EMAIL_FROM must match GMAIL_USER for Gmail SMTP.");
  }

  const safeUrl = escapeHtml(url);
  const safeName = escapeHtml(user.name);
  const transporter = nodemailer.createTransport({
    host: "smtp.gmail.com",
    port: 465,
    secure: true,
    auth: {
      user: gmailUser,
      pass: appPassword.replace(/\s/g, ""),
    },
  });

  await transporter.sendMail({
    from,
    to: user.email,
    subject: "Reset your Personal Tracker password",
    text: `Hello ${user.name},\n\nUse this link to reset your password: ${url}\n\nIf you didn't request this, you can ignore this email.`,
    html: `<p>Hello ${safeName},</p><p>Use the link below to reset your password. If you didn't request this, you can ignore this email.</p><p><a href="${safeUrl}">Reset password</a></p>`,
  });
}
