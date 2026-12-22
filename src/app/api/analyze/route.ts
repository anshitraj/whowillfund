import { NextResponse } from "next/server";
import { matchDomain, shortlist } from "@/lib/analyze/shortlist";
import { analyzeIdea } from "@/lib/analyze";
import { normalizeDomain } from "@/lib/analyze/domain";
import { clientIp, rateLimit } from "@/lib/rate-limit";

export async function GET(req: Request) {
  const input = new URL(req.url).searchParams.get("domain") ?? "";
  const domain = normalizeDomain(input);
  if (!domain) {
    return NextResponse.json({ error: "Enter a valid domain, like acme.com" }, { status: 400 });
  }

  const rl = rateLimit(`analyze:${clientIp(req)}`, 20);
  if (!rl.ok) {
    return NextResponse.json({ error: "Too many lookups. Try again in a minute." }, { status: 429 });
  }

  try {
    const profile = await matchDomain(domain);
    return NextResponse.json(
      { profile },
      { headers: { "cache-control": profile.ranked ? "public, s-maxage=3600, stale-while-revalidate=86400" : "no-store" } },
    );
  } catch (err) {
    console.error("[api/analyze]", err);
    return NextResponse.json({ error: "Could not analyze that domain." }, { status: 500 });
  }
}

export async function POST(req: Request) {
  if (!rateLimit(`analyze:${clientIp(req)}`, 20).ok) {
    return NextResponse.json({ error: "Too many lookups. Try again in a minute." }, { status: 429 });
  }
  const body = await req.json().catch(() => null);
  const idea = typeof body?.idea === "string" ? body.idea.trim() : "";
  if (idea.length < 8 || idea.length > 600) {
    return NextResponse.json({ error: "Describe your idea in 8 to 600 characters." }, { status: 400 });
  }
  const profile = await shortlist(await analyzeIdea(idea));
  return NextResponse.json({ profile }, { headers: { "Cache-Control": "no-store" } });
}
