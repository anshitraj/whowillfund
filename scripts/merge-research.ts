/**
 * Merges research-agent output (research/raw/*.json) into src/data/discovered.json.
 *
 * Every entry is schema-checked, normalised to the allowed enums, de-duplicated
 * against the curated list and against each other, and its URLs are fetched.
 * Rejected entries are listed with reasons in research/merge-report.md.
 *
 * Usage: npm run merge:research, then npm run contacts:seal
 * Emails and profiles go to private/contacts, never into the public file.
 * The output is rebuilt from scratch each run, so it is safe to re-run.
 */
import { execFile } from "node:child_process";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import { hasPrivateFiles, readPrivate, splitListings, writePrivate } from "./contact-files";
import { CURATED_PROGRAMS, DEFAULT_PERKS, DEFAULT_REQUIREMENTS } from "../src/data/programs";
import {
  PROGRAM_TYPES,
  REGIONS,
  SECTORS,
  STAGES,
  type Audience,
  type Cadence,
  type Contact,
  type Program,
  type Region,
  type Sector,
  type Stage,
} from "../src/lib/types";

const ROOT = join(__dirname, "..");
const RAW_DIR = join(ROOT, "research", "raw");
const OUT = join(ROOT, "src", "data", "discovered.json");
const REPORT = join(ROOT, "research", "merge-report.md");
const TODAY = new Date().toLocaleDateString("en-CA"); // local YYYY-MM-DD

const AUDIENCES: Audience[] = [
  "students",
  "young",
  "women",
  "underrepresented",
  "researchers",
  "nonprofit",
  "open-source",
  "repeat-founders",
  "solo",
];
const CADENCES: Cadence[] = ["rolling", "batch", "rounds", "always"];

const str = z.string().trim();
const optStr = z
  .string()
  .trim()
  .nullish()
  .transform((v) => (v ? v : undefined));

const Raw = z.object({
  name: str.min(2),
  org: optStr,
  type: z.enum(PROGRAM_TYPES),
  summary: str.min(20),
  amount: optStr,
  amountUsd: z.number().nonnegative().nullish(),
  equity: optStr,
  sectors: z.array(z.string()).nullish(),
  stages: z.array(z.string()).min(1),
  regions: z.array(z.string()).nullish(),
  audience: z.array(z.string()).nullish(),
  cadence: optStr,
  status: optStr,
  deadline: optStr,
  opensAt: optStr,
  website: z.string().url(),
  applyUrl: z.string().url().nullish(),
  x: optStr,
  email: optStr,
  requirements: z.array(z.string()).nullish(),
  perks: z.array(z.string()).nullish(),
  eligibilityNote: optStr,
  notability: str.min(4),
  sourceUrl: z.string().url().nullish(),
});
type RawEntry = z.infer<typeof Raw>;

const slugify = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/[\s_]+/g, "-")
    .replace(/-+/g, "-");

const hostOf = (u: string) => {
  try {
    return new URL(u).hostname.replace(/^www\./, "").toLowerCase();
  } catch {
    return "";
  }
};
const urlKey = (u: string) => {
  try {
    const x = new URL(u);
    return `${x.hostname.replace(/^www\./, "")}${x.pathname}`.replace(/\/$/, "").toLowerCase();
  } catch {
    return u;
  }
};

const STOP = new Set(["the", "for", "and", "of", "program", "programme", "fund", "grants", "grant", "startup", "startups", "accelerator", "ventures", "venture", "capital", "partners", "foundation"]);
const tokens = (s: string) =>
  new Set(
    s
      .toLowerCase()
      .replace(/[^a-z0-9 ]/g, " ")
      .split(/\s+/)
      .filter((t) => t.length > 1 && !STOP.has(t)),
  );
const similar = (a: string, b: string) => {
  const A = tokens(a);
  const B = tokens(b);
  if (!A.size || !B.size) return false;
  let inter = 0;
  for (const t of A) if (B.has(t)) inter++;
  return inter >= 2 && inter / Math.min(A.size, B.size) >= 0.75;
};

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";
const urlCache = new Map<string, Promise<number>>();
function status(url: string): Promise<number> {
  if (!urlCache.has(url)) {
    urlCache.set(
      url,
      (async () => {
        for (let attempt = 0; attempt < 2; attempt++) {
          try {
            const res = await fetch(url, {
              redirect: "follow",
              headers: { "user-agent": UA, accept: "text/html,application/xhtml+xml" },
              signal: AbortSignal.timeout(15_000),
            });
            await res.body?.cancel();
            return res.status;
          } catch {
            /* retry once */
          }
        }
        // Some government sites reject Node's TLS fingerprint; curl gets through.
        return new Promise<number>((resolve) => {
          execFile(
            "curl",
            ["-s", "-o", process.platform === "win32" ? "NUL" : "/dev/null", "-w", "%{http_code}", "-m", "20", "-L", "-A", UA, url],
            (_err, stdout) => resolve(Number(stdout) || 0),
          );
        });
      })(),
    );
  }
  return urlCache.get(url)!;
}
// Expired program domains get bought by casinos and parking pages.
const HIJACKED =
  /\b(online casino|casino bonus|slot (?:gacor|online)|judi online|sportsbook|betting odds|this domain (?:is|may be) for sale|buy this domain|domain is parked)\b/i;
async function hijacked(url: string): Promise<boolean> {
  try {
    const res = await fetch(url, {
      redirect: "follow",
      headers: { "user-agent": UA, accept: "text/html" },
      signal: AbortSignal.timeout(15_000),
    });
    const html = (await res.text()).slice(0, 300_000);
    return HIJACKED.test(html.replace(/<[^>]+>/g, " "));
  } catch {
    return false;
  }
}

// Bot walls and method quirks still mean the page exists.
const alive = (s: number) => (s >= 200 && s < 400) || [401, 403, 405, 406, 429, 999].includes(s);

function toProgram(r: RawEntry, file: string): Program {
  const sectors = (r.sectors ?? []).filter((s): s is Sector => (SECTORS as readonly string[]).includes(s));
  const stages = (r.stages ?? []).filter((s): s is Stage => (STAGES as readonly string[]).includes(s));
  let regions = (r.regions ?? []).filter((s): s is Region => (REGIONS as readonly string[]).includes(s));
  if (!regions.length) regions = ["global"];
  const audience = (r.audience ?? []).filter((s): s is Audience => (AUDIENCES as string[]).includes(s));
  const cadence = CADENCES.includes(r.cadence as Cadence) ? (r.cadence as Cadence) : r.type === "venture" ? "always" : "rolling";
  const isoDate = (v?: string | null) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null);
  // Past deadlines are kept: the round shows as "Ended" with its closing date.
  const deadline = isoDate(r.deadline);
  const opensAt = isoDate(r.opensAt);
  const ended = /closed|ended/i.test(r.status ?? "") || (deadline !== null && deadline < TODAY);
  const status: Program["status"] =
    opensAt && opensAt > TODAY && (ended || r.status === "upcoming") ? "upcoming" : ended ? "closed" : r.status === "upcoming" ? "upcoming" : "open";

  const contacts: Contact[] = [{ label: "Website", url: r.website }];
  const handle = r.x?.replace(/^@/, "").replace(/^https?:\/\/(x|twitter)\.com\//, "").split(/[/?]/)[0];
  if (handle && /^\w{1,15}$/.test(handle)) contacts.push({ label: `@${handle}`, url: `https://x.com/${handle}` });
  if (r.email && /^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(r.email)) contacts.push({ label: r.email, url: `mailto:${r.email}` });

  const clean = (xs: string[] | null | undefined) => (xs ?? []).map((x) => x.trim()).filter(Boolean).slice(0, 6);
  const requirements = clean(r.requirements);
  const perks = clean(r.perks);

  return {
    slug: slugify(r.name),
    name: r.name,
    org: r.org ?? r.name,
    type: r.type,
    summary: r.summary,
    amount: r.amount ?? "Varies",
    amountUsd: r.amountUsd && r.amountUsd > 0 ? Math.round(r.amountUsd) : undefined,
    equity: r.equity ?? (r.type === "grant" || r.type === "fellowship" ? "None" : "Equity"),
    sectors: sectors.slice(0, 5),
    stages,
    regions,
    audience: audience.length ? audience : undefined,
    cadence,
    status,
    deadline,
    opensAt,
    website: r.website,
    applyUrl: r.applyUrl ?? r.website,
    contacts,
    requirements: requirements.length >= 2 ? requirements : DEFAULT_REQUIREMENTS[r.type],
    perks: perks.length ? perks : DEFAULT_PERKS[r.type],
    eligibilityNote: r.eligibilityNote,
    notability: r.notability,
    source: "curated",
    sourceUrl: r.sourceUrl ?? undefined,
    lastVerified: TODAY,
    addedAt: TODAY,
    // research file the entry came from, for the report only
    ...({ _file: file } as object),
  } as Program;
}

async function main() {
  if (!hasPrivateFiles()) throw new Error("Run npm run contacts:open first, so existing contacts are kept.");
  const files = readdirSync(RAW_DIR).filter((f) => f.endsWith(".json")).sort();
  const rejected: string[] = [];
  const accepted: Program[] = [];

  const curatedSlugs = new Set(CURATED_PROGRAMS.map((p) => p.slug));
  const curatedUrls = new Set(CURATED_PROGRAMS.flatMap((p) => [urlKey(p.website), urlKey(p.applyUrl)]));

  const candidates: Program[] = [];
  for (const file of files) {
    let rows: unknown;
    try {
      rows = JSON.parse(readFileSync(join(RAW_DIR, file), "utf8"));
    } catch (e) {
      rejected.push(`| ${file} | (whole file) | invalid JSON: ${(e as Error).message} |`);
      continue;
    }
    if (!Array.isArray(rows)) {
      rejected.push(`| ${file} | (whole file) | not an array |`);
      continue;
    }
    for (const row of rows) {
      const parsed = Raw.safeParse(row);
      const name = (row as { name?: string })?.name ?? "?";
      if (!parsed.success) {
        rejected.push(`| ${file} | ${name} | schema: ${parsed.error.issues.map((i) => `${i.path.join(".")} ${i.message}`).join("; ")} |`);
        continue;
      }
      // Ended rounds stay listed; programs that stopped for good do not.
      if (/paused|discontinued|shut ?down|cancel/i.test(parsed.data.status ?? "")) {
        rejected.push(`| ${file} | ${name} | status ${parsed.data.status} |`);
        continue;
      }
      const p = toProgram(parsed.data, file);
      if (!p.stages.length) {
        rejected.push(`| ${file} | ${name} | no valid stages |`);
        continue;
      }
      candidates.push(p);
    }
  }

  // De-duplicate against the curated list and between agents.
  const seenSlugs = new Set<string>();
  const seenUrls = new Set<string>();
  const unique: Program[] = [];
  for (const p of candidates) {
    const file = (p as unknown as { _file: string })._file;
    // Non-Latin names slugify to "" (broken /p/ link); the directory is English-only.
    if (p.slug.length < 3 || !/[a-z]/i.test(p.name)) {
      rejected.push(`| ${file} | ${p.name} | name not in English (no usable slug) |`);
      continue;
    }
    const sameCurated = CURATED_PROGRAMS.find(
      (c) => c.slug === p.slug || (hostOf(c.website) === hostOf(p.website) && c.type === p.type && similar(c.name, p.name)),
    );
    if (curatedSlugs.has(p.slug) || sameCurated || (curatedUrls.has(urlKey(p.applyUrl)) && p.applyUrl !== p.website)) {
      rejected.push(`| ${file} | ${p.name} | duplicate of curated "${sameCurated?.name ?? p.slug}" |`);
      continue;
    }
    const dupe = unique.find(
      (u) => u.slug === p.slug || urlKey(u.applyUrl) === urlKey(p.applyUrl) || (hostOf(u.website) === hostOf(p.website) && similar(u.name, p.name)),
    );
    if (dupe || seenSlugs.has(p.slug) || (seenUrls.has(urlKey(p.applyUrl)) && p.applyUrl !== p.website)) {
      rejected.push(`| ${file} | ${p.name} | duplicate of "${dupe?.name ?? p.slug}" from another agent |`);
      continue;
    }
    seenSlugs.add(p.slug);
    seenUrls.add(urlKey(p.applyUrl));
    unique.push(p);
  }

  // Fetch every URL (12 at a time).
  const queue = [...unique];
  await Promise.all(
    Array.from({ length: 12 }, async () => {
      while (queue.length) {
        const p = queue.shift()!;
        const file = (p as unknown as { _file: string })._file;
        const site = await status(p.website);
        if (!alive(site)) {
          rejected.push(`| ${file} | ${p.name} | website ${p.website} returned ${site || "no response"} |`);
          continue;
        }
        if (await hijacked(p.website)) {
          rejected.push(`| ${file} | ${p.name} | website ${p.website} shows casino / parked-domain content |`);
          continue;
        }
        if (p.applyUrl !== p.website) {
          const apply = await status(p.applyUrl);
          if (!alive(apply)) p.applyUrl = p.website; // keep the program, fall back to the homepage
        }
        accepted.push(p);
      }
    }),
  );

  const order = { grant: 0, fellowship: 1, accelerator: 2, venture: 3 } as const;
  accepted.sort((a, b) => order[a.type] - order[b.type] || a.name.localeCompare(b.name));
  const out = accepted.map((p) => {
    const { _file, ...rest } = p as Program & { _file?: string };
    void _file;
    return rest;
  });
  const { open, paid } = splitListings(out);
  writeFileSync(OUT, `${JSON.stringify(open, null, 2)}\n`);
  const kept = Object.entries(readPrivate("listings")).filter(([slug]) => curatedSlugs.has(slug));
  writePrivate("listings", { ...Object.fromEntries(kept), ...paid });

  const byType = Object.fromEntries(PROGRAM_TYPES.map((t) => [t, out.filter((p) => p.type === t).length]));
  const report = [
    `# Research merge report (${TODAY})`,
    "",
    `Accepted **${out.length}** new programs: ${Object.entries(byType).map(([t, n]) => `${n} ${t}`).join(", ")}.`,
    `Rejected **${rejected.length}**.`,
    "",
    "| File | Program | Reason |",
    "| --- | --- | --- |",
    ...rejected.sort(),
    "",
  ].join("\n");
  writeFileSync(REPORT, report);
  console.log(`accepted ${out.length} (${JSON.stringify(byType)}), rejected ${rejected.length} → ${REPORT}`);
}

main();
