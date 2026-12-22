/**
 * Run the crawler locally: npm run crawl [-- --pages 10 --verify 0]
 * Without DATABASE_URL it runs as a dry run and only prints what it found.
 * Add --save to keep accepted programs in research/raw/crawler.json for merge:research.
 */
import { config } from "dotenv";
config({ path: ".env.local" });

async function main() {
  const { runCrawl, RUN_EVERY_MS } = await import("../src/lib/crawler");
  const arg = (name: string, fallback: number) => {
    const i = process.argv.indexOf(`--${name}`);
    return i > -1 ? Number(process.argv[i + 1]) : fallback;
  };
  const started = Date.now();
  const report = await runCrawl({ maxPages: arg("pages", 15), verify: arg("verify", 10), runIndex: arg("run", Math.floor(Date.now() / RUN_EVERY_MS)) });
  console.log(report.log.join("\n"));
  // --save: keep accepted finds for `npm run merge:research` (works without a database).
  if (process.argv.includes("--save") && report.accepted.length) {
    const { readFileSync, writeFileSync, existsSync } = await import("node:fs");
    const file = "research/raw/crawler.json";
    const prev: { slug?: string; name: string }[] = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : [];
    const known = new Set(prev.map((p) => p.name.toLowerCase()));
    const fresh = report.accepted
      .filter((p) => !known.has(p.name.toLowerCase()))
      .map((p) => ({ ...p, notability: `Found by crawler: ${p.notability}`, x: undefined, email: undefined }));
    writeFileSync(file, `${JSON.stringify([...prev, ...fresh], null, 2)}\n`);
    console.log(`saved ${fresh.length} new programs to ${file} — run npm run merge:research`);
  }
  console.log(
    `\ndiscovered=${report.discovered} processed=${report.processed} added=${report.added} updated=${report.updated} closed=${report.closed} verified=${report.verified} in ${((Date.now() - started) / 1000).toFixed(1)}s`,
  );
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
