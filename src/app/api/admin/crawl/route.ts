import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { runCrawl } from "@/lib/crawler";
import { PROGRAMS_TAG } from "@/lib/programs";

export const maxDuration = 300;

function authorized(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || secret.length < 16) return false;
  const given = Buffer.from(req.headers.get("authorization") ?? "");
  const want = Buffer.from(`Bearer ${secret}`);
  return given.length === want.length && timingSafeEqual(given, want);
}

/** Manual trigger for the crawler: curl -X POST -H "Authorization: Bearer $CRON_SECRET" /api/admin/crawl */
export async function POST(req: Request) {
  if (!authorized(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const url = new URL(req.url);
  const report = await runCrawl({
    maxPages: Number(url.searchParams.get("pages") ?? 30),
    verify: Number(url.searchParams.get("verify") ?? 25),
  });
  revalidateTag(PROGRAMS_TAG, "max");
  return NextResponse.json(report);
}
