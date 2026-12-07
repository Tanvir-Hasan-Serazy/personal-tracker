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
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.AUTH_EMAIL_FROM;

  if (!apiKey || !from) {
    throw new Error("Password reset email is not configured.");
  }

  const safeUrl = escapeHtml(url);
  const safeName = escapeHtml(user.name);
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to: [user.email],
      subject: "Reset your Personal Tracker password",
      html: `<p>Hello ${safeName},</p><p>Use the link below to reset your password. If you didn't request this, you can ignore this email.</p><p><a href="${safeUrl}">Reset password</a></p>`,
    }),
  });

  if (!response.ok) {
    throw new Error(`Password reset email delivery failed (${response.status}).`);
  }
}
