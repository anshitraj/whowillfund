import { createHash } from "node:crypto";
import { createRemoteJWKSet, jwtVerify } from "jose";
import { z } from "zod";
import { newToken } from "./tokens";

export const googleConfigured = () => Boolean(process.env.GOOGLE_CLIENT_ID?.trim() && process.env.GOOGLE_CLIENT_SECRET?.trim());

/** Must match an authorized redirect URI on the Google client exactly. */
const callback = (origin: string) => `${origin}/api/auth/callback/google`;

/** Where to send the browser, plus the values that prove the same browser came back. */
export function startGoogle(origin: string) {
  const state = newToken();
  const verifier = newToken();
  const nonce = newToken();
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.search = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID!.trim(),
    redirect_uri: callback(origin),
    response_type: "code",
    scope: "openid email profile",
    state,
    nonce,
    code_challenge: createHash("sha256").update(verifier).digest("base64url"),
    code_challenge_method: "S256",
    prompt: "select_account",
  }).toString();
  return { url: url.href, state, verifier, nonce };
}

const claims = z.object({
  email: z.email().max(254),
  // Applications and purchases are keyed by email, so an unverified one is never accepted.
  email_verified: z.literal(true),
  name: z.string().optional(),
  picture: z.url({ protocol: /^https$/ }).optional().catch(undefined),
});

let keys: ReturnType<typeof createRemoteJWKSet> | undefined;

/** Swaps the one-time code for a verified Google identity. Throws when anything doesn't check out. */
export async function finishGoogle(origin: string, code: string, verifier: string, nonce: string) {
  const audience = process.env.GOOGLE_CLIENT_ID!.trim();
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    body: new URLSearchParams({
      grant_type: "authorization_code",
      code,
      code_verifier: verifier,
      client_id: audience,
      client_secret: process.env.GOOGLE_CLIENT_SECRET!.trim(),
      redirect_uri: callback(origin),
    }),
    redirect: "error", cache: "no-store", signal: AbortSignal.timeout(8000),
  });
  const body = await response.json().catch(() => null);
  if (!response.ok || typeof body?.id_token !== "string") {
    // Google's short error name (such as invalid_client) says what to fix and holds no personal data.
    throw new Error("Google token exchange failed: " + String(body?.error ?? response.status).slice(0, 60));
  }
  keys ??= createRemoteJWKSet(new URL("https://www.googleapis.com/oauth2/v3/certs"));
  const { payload } = await jwtVerify(body.id_token, keys, {
    audience, issuer: ["https://accounts.google.com", "accounts.google.com"], algorithms: ["RS256"],
  });
  if (payload.nonce !== nonce) throw new Error("Google sign-in nonce mismatch");
  const user = claims.parse(payload);
  return { email: user.email, name: user.name?.trim().slice(0, 120) || null, image: user.picture ?? null };
}
