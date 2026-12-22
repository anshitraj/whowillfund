import { getSql } from "../db";

const TWELVE_HOURS = 12 * 60 * 60 * 1000;
let scheduled = false;

export function scheduleLocalChecks() {
  if (scheduled) return;
  scheduled = true;
  async function tick() {
    let delay = 30 * 60 * 1000;
    try {
      const sql = getSql();
      if (!sql) return;
      const [row] = await sql`select extract(epoch from (now() - max(finished_at))) * 1000 as elapsed from crawl_runs`;
      if (row.elapsed != null && Number(row.elapsed) < TWELVE_HOURS) {
        delay = TWELVE_HOURS - Number(row.elapsed);
      } else {
        const { runCrawl } = await import("./index");
        const report = await runCrawl({ maxPages: 0, verify: 25 });
        console.log(`[crawler] Verified ${report.verified} listings, ${report.closed} newly closed.`);
        delay = TWELVE_HOURS;
      }
    } catch {
      console.warn("[crawler] Local refresh failed. Retrying in 30 minutes.");
    }
    setTimeout(tick, Math.max(60_000, delay)).unref();
  }
  void tick();
}
