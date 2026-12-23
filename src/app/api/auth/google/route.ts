import { NextResponse, type NextRequest } from "next/server";
import { authConfigured } from "@/auth";
import { startGoogle } from "@/lib/auth/google";
import { cookieOptions, flowCookie } from "@/lib/auth/session";
import { safeNext } from "@/lib/safe-next";

/** Sends the browser to Google. */
export async function GET(request: NextRequest) {
  const { origin, searchParams } = request.nextUrl;
  const next = safeNext(searchParams.get("next"));
  if (!authConfigured()) return NextResponse.redirect(new URL("/login", origin));
  const { url, ...flow } = startGoogle(origin);
  const response = NextResponse.redirect(url);
  response.headers.set("Cache-Control", "no-store");
  response.cookies.set(flowCookie, JSON.stringify({ ...flow, next }), { ...cookieOptions, maxAge: 600 });
  return response;
}
