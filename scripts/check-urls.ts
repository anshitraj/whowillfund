/**
 * Checks every website / apply URL in the curated seed list.
 * Usage: npx tsx scripts/check-urls.ts
 */
import { SEED_PROGRAMS } from "../src/data/programs";

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";

async function check(url: string) {
  try {
    const res = await fetch(url, {
      redirect: "follow",
      headers: { "user-agent": UA, accept: "text/html" },
      signal: AbortSignal.timeout(15000),
    });
    return { status: res.status, final: res.url };
  } catch (e) {
    return { status: 0, final: String((e as Error).message ?? e) };
  }
}

async function main() {
  const urls = new Map<string, string[]>();
  for (const p of SEED_PROGRAMS) {
    for (const u of new Set([p.website, p.applyUrl])) {
      urls.set(u, [...(urls.get(u) ?? []), p.slug]);
    }
  }
  const entries = [...urls.entries()];
  const results: string[] = [];
  const queue = [...entries];
  await Promise.all(
    Array.from({ length: 12 }, async () => {
      while (queue.length) {
        const [url, slugs] = queue.shift()!;
        const r = await check(url);
        const ok = r.status >= 200 && r.status < 400;
        if (!ok) results.push(`${r.status}\t${url}\t${slugs.join(",")}\t${r.final}`);
      }
    }),
  );
  console.log(`checked ${entries.length} urls, ${results.length} not OK`);
  for (const r of results.sort()) console.log(r);
}

main();
