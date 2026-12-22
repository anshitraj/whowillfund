/**
 * Broad Exa sweep: hundreds of targeted searches (type × sector, type × region, known funders),
 * no date limit, so it finds established programs rather than only recent news.
 * Every page goes through AI extraction + the crawler's notability gate.
 * Output: research/raw/exa-sweep.json (then `npm run merge:research`).
 *
 * Usage: npm run sweep [-- --results 20 --concurrency 8 --limit 2000]
 * Cost: ~$0.005 per search + ~$0.001 per page on Exa; one flash-lite call per page.
 */
import { config } from "dotenv";
config({ path: ".env.local" });
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import Exa from "exa-js";

const arg = (name: string, fallback: number) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 ? Number(process.argv[i + 1]) : fallback;
};

const TYPES = [
  "non-dilutive grant program for startups, apply",
  "startup accelerator program with investment, applications",
  "fellowship for startup founders with funding",
  "pre-seed and seed venture capital firm that accepts pitches from founders",
];
const SECTORS = [
  "AI", "web3 and blockchain", "fintech", "climate tech", "health tech", "biotech and life sciences",
  "developer tools", "B2B SaaS", "consumer apps", "deep tech", "hardware", "robotics", "open source software",
  "cybersecurity", "edtech", "gaming", "marketplaces", "social impact", "defense and dual-use",
];
const REGIONS = [
  "United States", "Canada", "Latin America", "Europe", "United Kingdom", "Germany", "France", "Nordics",
  "India", "Singapore and Southeast Asia", "Japan and Korea", "Middle East and UAE", "Saudi Arabia",
  "Africa", "Nigeria and Kenya", "Australia and New Zealand", "Israel",
];
const FUNDERS = [
  "government innovation agency startup funding call",
  "national research council small business innovation grant",
  "university venture fund for student and alumni founders",
  "corporate venture capital startup program open applications",
  "big tech company startup accelerator equity-free",
  "philanthropic foundation grant for social enterprises and startups",
  "women founders fund open applications",
  "black and underrepresented founders accelerator with investment",
  "student entrepreneurship fellowship with stipend",
  "PhD and scientist founder fellowship deep tech",
  "climate startup prize competition with cash award",
  "health innovation challenge funding for startups",
  "layer 1 blockchain foundation developer grants program",
  "DAO grants program for builders",
  "open source maintainer grant fund",
  "AI safety research grants for startups and nonprofits",
  "space tech startup accelerator",
  "agritech startup accelerator and grants",
  "impact investor seed fund emerging markets",
  "micro VC fund pre-seed checks solo founders",
];

const QUERIES = [
  ...TYPES.flatMap((t) => SECTORS.map((s) => `${s} ${t}`)),
  ...TYPES.flatMap((t) => REGIONS.map((r) => `${t} in ${r}`)),
  ...FUNDERS,
];

const SKIP_HOST =
  /(^|\.)(x\.com|twitter\.com|reddit\.com|linkedin\.com|facebook\.com|instagram\.com|youtube\.com|medium\.com|quora\.com|wikipedia\.org|crunchbase\.com|pitchbook\.com|tracxn\.com|glassdoor\.com|indeed\.com)$/;

const hostOf = (u: string) => {
  try {
    return new URL(u).hostname.replace(/^www\./, "").toLowerCase();
  } catch {
    return "";
  }
};

async function pool<T>(items: T[], n: number, fn: (t: T) => Promise<void>) {
  const q = [...items];
  await Promise.all(Array.from({ length: n }, async () => {
    while (q.length) await fn(q.shift()!);
  }));
}

async function main() {
  const results = arg("results", 20);
  const concurrency = arg("concurrency", 8);
  const limit = arg("limit", 3000);
  const key = process.env.EXA_API_KEY;
  if (!key) throw new Error("EXA_API_KEY missing");
  const exa = new Exa(key);

  const { SEED_PROGRAMS } = await import("../src/data/programs");
  const { extract, toProgram, REMOVED } = await import("../src/lib/crawler");
  const { checkNotability, trustedDomains } = await import("../src/lib/crawler/notability");
  const { registrableDomain } = await import("../src/lib/analyze/domain");
  const { getModel } = await import("../src/lib/ai");
  if (!getModel("fast")) throw new Error("No AI model configured");

  // 1. Search.
  const pages = new Map<string, { url: string; title: string; text: string }>();
  let searches = 0;
  await pool(QUERIES, 6, async (q) => {
    try {
      const res = await exa.search(q, { numResults: results, contents: { text: { maxCharacters: 7000 } } });
      searches++;
      for (const r of res.results) {
        const text = (r as { text?: string }).text ?? "";
        if (text.length < 300 || SKIP_HOST.test(hostOf(r.url)) || pages.has(r.url)) continue;
        pages.set(r.url, { url: r.url, title: r.title ?? "", text });
      }
    } catch (e) {
      console.log(`search failed "${q}": ${(e as Error).message}`);
    }
  });
  const candidates = [...pages.values()].slice(0, limit);
  console.log(`${searches}/${QUERIES.length} searches → ${pages.size} unique pages, extracting ${candidates.length}`);

  // 2. Extract + gate.
  const known = SEED_PROGRAMS.map((p) => ({ slug: p.slug, words: p.name.toLowerCase(), domain: registrableDomain(hostOf(p.website)), type: p.type }));
  const trusted = trustedDomains(SEED_PROGRAMS.map((p) => p.website));
  const today = new Date().toLocaleDateString("en-CA");
  const out = new Map<string, Record<string, unknown>>();
  const log: string[] = [];
  const counts = { extracted: 0, dupe: 0, rejected: 0, accepted: 0, lowconf: 0 };
  let done = 0;

  await pool(candidates, concurrency, async (c) => {
    const items = await extract({ ...c, source: "exa" }, log);
    done++;
    if (done % 100 === 0) console.log(`…${done}/${candidates.length} pages, ${counts.accepted} accepted`);
    for (const e of items) {
      counts.extracted++;
      if (e.confidence < 0.75 || e.status === "closed" || !e.website || SKIP_HOST.test(hostOf(e.website))) {
        counts.lowconf++;
        continue;
      }
      const p = toProgram(e, { ...c, source: "exa" }, today);
      if (REMOVED.test(p.name)) continue;
      const domain = registrableDomain(hostOf(p.website));
      const first = p.name.toLowerCase().split(/\s+/)[0];
      if (out.has(p.slug) || known.some((k) => k.slug === p.slug || (k.domain === domain && k.type === p.type && k.words.split(/\s+/)[0] === first))) {
        counts.dupe++;
        continue;
      }
      const notable = await checkNotability({ name: e.name, org: p.org, website: p.website, notability: e.notability, summary: p.summary }, trusted);
      if (!notable.ok) {
        counts.rejected++;
        log.push(`rejected: ${p.name} — ${notable.reason}`);
        continue;
      }
      if (out.has(p.slug)) continue;
      counts.accepted++;
      out.set(p.slug, {
        ...p,
        notability: notable.tier === "corroborated" ? `Covered by ${notable.reason}` : notable.reason.replace(/^org already in index/, "Run by an organisation already in the index"),
        sourceUrl: c.url,
      });
      log.push(`ACCEPTED: ${p.name} [${p.type}] — ${notable.reason}`);
    }
  });

  const root = join(__dirname, "..", "research");
  writeFileSync(join(root, "raw", "exa-sweep.json"), `${JSON.stringify([...out.values()], null, 2)}\n`);
  writeFileSync(join(root, "exa-sweep-log.txt"), `${log.sort().join("\n")}\n`);
  console.log(`done: ${JSON.stringify(counts)} → research/raw/exa-sweep.json (log: research/exa-sweep-log.txt)`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
