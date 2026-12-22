import { compactVerify, createRemoteJWKSet } from "jose";
import { z } from "zod";
import { mailConfigured, sendEmail } from "@/lib/email/resend";
import { codeEmail, welcomeEmail } from "@/lib/email/templates";

const eventSchema = z.discriminatedUnion("event_type", [
  z.object({
    event_id: z.uuid(),
    event_type: z.literal("send.otp"),
    timestamp: z.iso.datetime({ offset: true }).optional(),
    // A first-time sign-in has an address but may not have a user ID yet.
    user: z.object({ email: z.email() }),
    event_data: z.object({
      otp_code: z.string().regex(/^\d{6}$/),
      otp_type: z.enum(["sign-in", "email-verification", "forget-password"]),
      expires_at: z.iso.datetime({ offset: true }),
      delivery_preference: z.literal("email").optional(),
    }),
  }),
  z.object({
    event_id: z.uuid(),
    event_type: z.literal("user.created"),
    user: z.object({
      id: z.string().min(1).max(128), email: z.email(),
      email_verified: z.boolean(), banned: z.boolean().nullish(),
    }),
  }),
]);

let keys: ReturnType<typeof createRemoteJWKSet> | undefined;

async function verify(headers: Headers, raw: Buffer, base: string) {
  const get = (field: string) => headers.get("neon-better-auth-" + field);
  const signature = get("signature");
  const kid = get("signature-kid");
  const timestamp = get("timestamp");
  if (!signature || !kid || !timestamp || !/^\d{13}$/.test(timestamp) ||
      Math.abs(Date.now() - Number(timestamp)) > 300_000) return false;
  const parts = /^([\w-]+)\.\.([\w-]+)$/.exec(signature);
  if (!parts) return false;

  // Neon signs a detached JWS over timestamp + "." + base64url(exact request bytes).
  const payload = Buffer.from(timestamp + "." + raw.toString("base64url")).toString("base64url");
  const jwks = keys ??= createRemoteJWKSet(new URL(base.replace(/\/+$/, "") + "/.well-known/jwks.json"), {
    timeoutDuration: 2000,
  });
  const { protectedHeader } = await compactVerify(
    [parts[1], payload, parts[2]].join("."),
    (header, token) => jwks({ ...header, kid }, token),
    { algorithms: ["EdDSA"] },
  );
  return protectedHeader.kid === undefined || protectedHeader.kid === kid;
}

export async function POST(request: Request) {
  const base = process.env.NEON_AUTH_BASE_URL;
  if (!base || !mailConfigured()) return new Response(null, { status: 503 });
  const limit = 64 * 1024;
  if (Number(request.headers.get("content-length")) > limit) return new Response(null, { status: 413 });
  const raw = Buffer.from(await request.arrayBuffer());
  if (raw.length > limit) return new Response(null, { status: 413 });
  if (!await verify(request.headers, raw, base).catch(() => false)) return new Response(null, { status: 401 });

  let event;
  try {
    event = eventSchema.parse(JSON.parse(raw.toString("utf8")));
  } catch {
    return new Response(null, { status: 400 });
  }
  if (event.event_id !== request.headers.get("neon-better-auth-event-id") ||
      event.event_type !== request.headers.get("neon-better-auth-event-type")) return new Response(null, { status: 400 });

  try {
    if (event.event_type === "send.otp") {
      const { otp_code, otp_type, expires_at } = event.event_data;
      const expiry = new Date(expires_at);
      if (expiry.getTime() <= Date.now()) return new Response(null, { status: 400 });
      await sendEmail(event.user.email, codeEmail(otp_code, expiry, otp_type, event.timestamp ? new Date(event.timestamp) : undefined), "otp/" + event.event_id);
    } else if (event.user.email_verified && !event.user.banned) {
      await sendEmail(event.user.email, welcomeEmail(), "welcome/" + event.user.id);
    }
    return new Response(null, { status: 204 });
  } catch {
    // Neon retries failed delivery. Never include payloads or codes in logs or responses.
    return new Response(null, { status: 502 });
  }
}
