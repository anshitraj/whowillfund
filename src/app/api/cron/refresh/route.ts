import { handleSchedule } from "@vercel/schedules";
import { revalidateTag } from "next/cache";
import { runCrawl } from "@/lib/crawler";
import { PROGRAMS_TAG } from "@/lib/programs";

export const maxDuration = 300;

/**
 * Private scheduled function (see vercel.json → schedules.refresh-programs).
 * Only Vercel's scheduler can invoke it, so there is no secret to check.
 */
export const POST = handleSchedule(async (meta) => {
  const report = await runCrawl({ maxPages: 12, verify: 25 });
  if (!report.verified && !report.updated && !report.added) throw new Error("No program updates or successful checks.");
  revalidateTag(PROGRAMS_TAG, "max");
  console.log(
    `[cron] ${meta.name} ${meta.executionId}: discovered=${report.discovered} added=${report.added} updated=${report.updated} closed=${report.closed} verified=${report.verified}`,
  );
});
