import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { authConfigured } from "@/auth";
import { createCode, useCode as redeemCode } from "@/lib/auth/email-code";
import { cookieOptions, emailCookie, signIn } from "@/lib/auth/session";
import { mailConfigured, sendEmail } from "@/lib/email/resend";
import { codeEmail } from "@/lib/email/templates";
import { clientIp, rateLimit } from "@/lib/rate-limit";

const bodySchema = z.union([
  z.object({ email: z.string().trim().toLowerCase().max(254).pipe(z.email()) }),
  z.object({ code: z.string().regex(/^\d{6}$/) }),
]);
const reply = (status: number) => NextResponse.json({ ok: status === 200 },
  { status, headers: { "Cache-Control": "no-store", ...(status === 429 ? { "Retry-After": "60" } : {}) } });

/** `{ email }` sends a sign-in code. `{ code }` signs in the browser that asked for it. */
export async function POST(request: NextRequest) {
  if (request.headers.get("origin") !== request.nextUrl.origin) return reply(403);
  if (!authConfigured() || !mailConfigured()) return reply(503);
  const body = bodySchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return reply(400);
  const sending = "email" in body.data;
  if (!rateLimit(`email:${sending ? "send" : "verify"}:${clientIp(request)}`, sending ? 6 : 12).ok) return reply(429);
  try {
    if ("email" in body.data) {
      const { email } = body.data;
      const made = await createCode(email);
      if (!made) return reply(429);
      await sendEmail(email, codeEmail(made.code, made.expires, "sign-in", made.issued), "otp/" + crypto.randomUUID());
      const response = reply(200);
      response.cookies.set(emailCookie, made.token, { ...cookieOptions, maxAge: made.maxAge });
      return response;
    }
    const token = request.cookies.get(emailCookie)?.value;
    const email = token ? await redeemCode(token, body.data.code) : null;
    if (!email) return reply(401);
    const response = reply(200);
    await signIn(response, { email });
    response.cookies.set(emailCookie, "", { ...cookieOptions, maxAge: 0 });
    return response;
  } catch {
    // Never include addresses or codes in logs.
    console.error("[auth] Email sign-in failed while", sending ? "sending" : "verifying");
    return reply(502);
  }
}
