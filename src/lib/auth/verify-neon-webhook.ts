import "server-only";

import { createRemoteJWKSet, compactVerify } from "jose";

const MAX_TIMESTAMP_AGE_MS = 5 * 60 * 1000;

type NeonWebhookPayload = {
  event_type?: string;
  [key: string]: unknown;
};

function getHeader(headers: Headers, ...names: string[]): string | null {
  for (const name of names) {
    const value = headers.get(name);
    if (value) return value;
  }

  return null;
}

export async function verifyNeonWebhook(
  rawBody: string,
  headers: Headers,
): Promise<NeonWebhookPayload> {
  const signature = getHeader(
    headers,
    "neon-better-auth-signature",
    "x-neon-signature",
  );
  const keyId = getHeader(
    headers,
    "neon-better-auth-signature-kid",
    "x-neon-signature-kid",
  );
  const timestamp = getHeader(
    headers,
    "neon-better-auth-timestamp",
    "x-neon-timestamp",
  );

  if (!signature || !keyId || !timestamp) {
    throw new Error("Missing Neon webhook signature headers");
  }

  const timestampMs = Number(timestamp);
  if (
    !Number.isFinite(timestampMs) ||
    Math.abs(Date.now() - timestampMs) > MAX_TIMESTAMP_AGE_MS
  ) {
    throw new Error("Neon webhook timestamp is invalid or expired");
  }

  const authBaseUrl = process.env.NEON_AUTH_BASE_URL;
  if (!authBaseUrl) {
    throw new Error("NEON_AUTH_BASE_URL is required");
  }

  // Neon sends a detached JWS: protected-header..signature
  const [protectedHeader, emptyPayload, signaturePart] = signature.split(".");
  if (!protectedHeader || emptyPayload !== "" || !signaturePart) {
    throw new Error("Malformed Neon detached JWS");
  }

  // Neon signs: protectedHeader.base64url(timestamp + "." + base64url(body))
  const bodyBase64Url = Buffer.from(rawBody, "utf8").toString("base64url");
  const signedPayload = `${timestamp}.${bodyBase64Url}`;
  const detachedPayload = Buffer.from(signedPayload, "utf8").toString(
    "base64url",
  );

  const completeJws = `${protectedHeader}.${detachedPayload}.${signaturePart}`;

  const jwksUrl = new URL(
    ".well-known/jwks.json",
    authBaseUrl.endsWith("/") ? authBaseUrl : `${authBaseUrl}/`,
  );

  const jwks = createRemoteJWKSet(jwksUrl);
  const { protectedHeader: verifiedHeader } = await compactVerify(
    completeJws,
    jwks,
  );

  if (verifiedHeader.alg !== "EdDSA" || verifiedHeader.kid !== keyId) {
    throw new Error("Neon webhook signing key does not match");
  }

  // Parse only after the signature has been verified.
  return JSON.parse(rawBody) as NeonWebhookPayload;
}
