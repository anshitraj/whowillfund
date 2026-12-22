import { handleSchedule } from "@vercel/schedules";
import { sendAlerts } from "@/lib/alerts";

export const maxDuration = 300;

/** Private scheduled function (see vercel.json → schedules.send-alerts). */
export const POST = handleSchedule(async (meta) => {
  const report = await sendAlerts();
  console.log(`[cron] ${meta.name} ${meta.executionId}: accounts=${report.accounts} sent=${report.sent} failed=${report.failed}`);
  if (report.failed && !report.sent) throw new Error("No alert email could be sent.");
});
