import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { authConfigured } from "@/auth";
import { finishGoogle } from "@/lib/auth/google";
import { cookieOptions, flowCookie, signIn } from "@/lib/auth/session";
import { digest } from "@/lib/auth/tokens";
import { safeNext } from "@/lib/safe-next";

const flowSchema = z.object({ state: z.string(), verifier: z.string(), nonce: z.string(), next: z.string() });

function readFlow(raw: string | undefined) {
  try {
    return flowSchema.parse(JSON.parse(raw ?? ""));
  } catch {
    return null;
  }
}

/** Google sends people back here with a one-time code. */
export async function GET(request: NextRequest) {
  const { origin, searchParams } = request.nextUrl;
  const flow = readFlow(request.cookies.get(flowCookie)?.value);
  const next = safeNext(flow?.next);
  const finish = (path: string) => {
    const response = NextResponse.redirect(new URL(path, origin));
    response.headers.set("Cache-Control", "no-store");
    response.cookies.set(flowCookie, "", { ...cookieOptions, maxAge: 0 });
    return response;
  };
  const failed = (reason: "cancelled" | "failed") => finish(`/login?error=${reason}&next=${encodeURIComponent(next)}`);

  if (searchParams.get("error") === "access_denied") return failed("cancelled");
  const code = searchParams.get("code");
  const state = searchParams.get("state");
  // The state must match the cookie set in this same browser, or the link came from somewhere else.
  if (!authConfigured() || !flow || !code || !state ||
      !timingSafeEqual(Buffer.from(digest(state)), Buffer.from(digest(flow.state)))) return failed("failed");

  try {
    const person = await finishGoogle(origin, code, flow.verifier, flow.nonce);
    const response = finish(next);
    await signIn(response, person);
    return response;
  } catch (error) {
    console.error("[auth] Google sign-in failed:", error instanceof Error ? `${error.name} ${error.message.slice(0, 120)}` : "unknown");
    return failed("failed");
  }
}
