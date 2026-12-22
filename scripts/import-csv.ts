/**
 * Imports a CSV of funding leads (e.g. collected from X/Twitter) into research/raw/<name>.json.
 *
 * Each row is pre-filtered (no hackathons, closed or past-deadline rows, rows without an
 * official link), its official page is fetched and read by the AI model, and the result goes
 * through the same notability gate as the crawler. Then run `npm run merge:research`.
 *
 * Usage: npm run import:csv -- path/to/file.csv [--out twitter] [--only-ended]
 */
import { config } from "dotenv";
config({ path: ".env.local" });
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";

function parseCsv(text: string): Record<string, string>[] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else quoted = false;
      } else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") {
      row.push(field);
      field = "";
    } else if (c === "\n") {
      row.push(field.replace(/\r$/, ""));
      rows.push(row);
      row = [];
      field = "";
    } else field += c;
  }
  if (field || row.length) rows.push([...row, field]);
  const [header, ...body] = rows;
  return body.filter((r) => r.length > 3).map((r) => Object.fromEntries(header.map((h, i) => [h.trim(), (r[i] ?? "").trim()])));
}

const isUrl = (s: string) => /^https?:\/\/[^\s]+$/i.test(s);
const SOCIAL_HOST = /(^|\.)(x\.com|twitter\.com|linkedin\.com|t\.co|devpost\.com|lu\.ma|luma\.com|eventbrite\.com|forms\.gle|docs\.google\.com|typeform\.com)$/i;
const hostOf = (u: string) => {
  try {
    return new URL(u).hostname.replace(/^www\./, "").toLowerCase();
  } catch {
    return "";
  }
};

async function pageText(url: string): Promise<{ title: string; text: string } | null> {
  try {
    const res = await fetch(url, { redirect: "follow", headers: { "user-agent": UA, accept: "text/html" }, signal: AbortSignal.timeout(15_000) });
    if (!res.ok && ![401, 403, 429].includes(res.status)) return null;
    const html = (await res.text()).slice(0, 500_000);
    const title = html.match(/<title[^>]*>([^<]*)/i)?.[1]?.trim() ?? "";
    const text = html
      .replace(/<(script|style|noscript|svg)[\s\S]*?<\/\1>/gi, " ")
      .replace(/<[^>]+>/g, " ")
      .replace(/&nbsp;|&#160;/g, " ")
      .replace(/&amp;/g, "&")
      .replace(/\s+/g, " ")
      .trim();
    return { title, text };
  } catch {
    return null;
  }
}

async function main() {
  const file = process.argv[2];
  if (!file) throw new Error("usage: npm run import:csv -- path/to/file.csv [--out name]");
  const outName = process.argv.includes("--out") ? process.argv[process.argv.indexOf("--out") + 1] : "csv-import";
  const tomorrow = new Date(Date.now() + 86_400_000).toLocaleDateString("en-CA");

  const { SEED_PROGRAMS } = await import("../src/data/programs");
  const { extract, toProgram, REMOVED } = await import("../src/lib/crawler");
  const { checkNotability, trustedDomains } = await import("../src/lib/crawler/notability");
  const { getModel } = await import("../src/lib/ai");
  if (!getModel("fast")) throw new Error("No AI model configured (set GOOGLE_VERTEX_PROJECT or GEMINI_API_KEY)");

  const rows = parseCsv(readFileSync(file, "utf8"));
  const skipped: Record<string, number> = {};
  const skip = (why: string) => {
    skipped[why] = (skipped[why] ?? 0) + 1;
    return false;
  };

  // --only-ended: import just the rows whose round has closed (shown as "Ended" on the site).
  const onlyEnded = process.argv.includes("--only-ended");
  const isEnded = (r: Record<string, string>) => /closed/i.test(r.status) || Boolean(r.deadline && /^\d{4}-\d{2}-\d{2}$/.test(r.deadline) && r.deadline < tomorrow);
  const queue = rows.filter((r) => {
    if (/hackathon/i.test(r.type) || /hackathon|buildathon/i.test(r.tags)) return skip("hackathon / event");
    if (onlyEnded && !isEnded(r)) return skip("still open (not in --only-ended run)");
    if (!onlyEnded && isEnded(r)) return skip("ended (use --only-ended)");
    const url = [r.official_source, r.apply_url, r.website].find((u) => isUrl(u) && !SOCIAL_HOST.test(hostOf(u)));
    if (!url) return skip("no official link");
    if (REMOVED.test(r.name)) return skip("deliberately delisted");
    (r as Record<string, string>)._url = url;
    return true;
  });

  const known = SEED_PROGRAMS.map((p) => ({ slug: p.slug, name: p.name.toLowerCase(), host: hostOf(p.website) }));
  const trusted = trustedDomains(SEED_PROGRAMS.map((p) => p.website));
  const today = new Date().toLocaleDateString("en-CA");
  const out: Record<string, unknown>[] = [];
  const log: string[] = [];
  const seen = new Set<string>();

  console.log(`${rows.length} rows → ${queue.length} to check (skipped ${JSON.stringify(skipped)})`);

  let done = 0;
  const work = [...queue];
  await Promise.all(
    Array.from({ length: 4 }, async () => {
      while (work.length) {
        const r = work.shift()!;
        const url = (r as Record<string, string>)._url;
        done++;
        const page = await pageText(url);
        if (!page || page.text.length < 300) {
          log.push(`no readable page: ${r.name} (${url})`);
          continue;
        }
        const lead = `Lead from a list compiled from X/Twitter (may be wrong): name="${r.name}", organization="${r.organization}", type="${r.type}", amount="${r.amount}", deadline="${r.deadline}", stage="${r.stage}", geography="${r.geography}", notes="${r.notes}". Verify against the official page text below; the page wins.`;
        const items = await extract({ url, title: page.title, text: `${lead}\n\nOFFICIAL PAGE:\n${page.text.slice(0, 9000)}`, source: "exa" }, log);
        // Keep the item that matches this row (the page may list several programs).
        const e =
          items.find((i) => i.name.toLowerCase().includes(r.name.toLowerCase().split(/[–(-]/)[0].trim().slice(0, 12))) ?? items[0];
        if (!e || e.confidence < 0.7 || (!onlyEnded && e.status === "closed")) {
          log.push(`not extracted / low confidence: ${r.name}`);
          continue;
        }
        const p = toProgram(e, { url, title: page.title, text: "", source: "exa" }, today);
        const dupe = known.find((k) => k.slug === p.slug || (k.host === hostOf(p.website) && k.name.split(" ")[0] === p.name.toLowerCase().split(" ")[0]));
        if (dupe || seen.has(p.slug)) {
          log.push(`duplicate: ${r.name} → ${dupe?.slug ?? p.slug}`);
          continue;
        }
        const notable = await checkNotability({ name: e.name, org: p.org, website: p.website, notability: e.notability, summary: p.summary }, trusted);
        if (!notable.ok) {
          log.push(`rejected (not well known): ${p.name} — ${notable.reason}`);
          continue;
        }
        seen.add(p.slug);
        out.push({
          ...p,
          x: /^@?\w{1,15}$/.test(r.x_handle) && r.source !== "x" ? r.x_handle.replace(/^@/, "") : undefined,
          notability: notable.tier === "corroborated" ? `Covered by ${notable.reason}` : notable.reason.replace(/^org already in index/, "Run by an organisation already in the index"),
          sourceUrl: url,
        });
        log.push(`ACCEPTED: ${p.name} [${p.type}] — ${notable.reason}`);
        if (done % 20 === 0) console.log(`…${done}/${queue.length}`);
      }
    }),
  );

  const dest = join(__dirname, "..", "research", "raw", `${outName}.json`);
  writeFileSync(dest, `${JSON.stringify(out, null, 2)}\n`);
  writeFileSync(join(__dirname, "..", "research", `${outName}-import-log.txt`), `${log.sort().join("\n")}\n`);
  console.log(`accepted ${out.length} of ${queue.length} → ${dest}\nlog → research/${outName}-import-log.txt\nnext: npm run merge:research`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
