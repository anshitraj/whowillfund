import { neonAuth } from "@/lib/auth/server";
import { clientIp, rateLimit } from "@/lib/rate-limit";

type Ctx = { params: Promise<{ path: string[] }> };

const notConfigured = () => Response.json({ error: "Auth is not configured" }, { status: 503 });

export async function GET(req: Request, ctx: Ctx) {
  const a = neonAuth();
  return a ? a.handler().GET(req, ctx) : notConfigured();
}

export async function POST(req: Request, ctx: Ctx) {
  const path = (await ctx.params).path.join("/");
  if ((path === "email-otp/send-verification-otp" || path === "sign-in/email-otp") &&
      !rateLimit(`email:${path}:${clientIp(req)}`, path.startsWith("sign-in") ? 12 : 6).ok) {
    return Response.json({ message: "Please wait a minute and try again." },
      { status: 429, headers: { "Retry-After": "60" } });
  }
  const a = neonAuth();
  return a ? a.handler().POST(req, ctx) : notConfigured();
}
