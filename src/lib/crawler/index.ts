import { generateText, Output } from "ai";
import { z } from "zod";
import { SEED_PROGRAMS } from "@/data/programs";
import { mergeProgram, programId, uniquePrograms } from "@/lib/program-identity";
import { getModel } from "@/lib/ai";
import { cleanPlaces } from "@/lib/countries";
import { safeFetchPage } from "@/lib/analyze/safe-fetch";
import { registrableDomain } from "@/lib/analyze/domain";
import { getSql } from "@/lib/db";
import { REGIONS, SECTORS, STAGES, type Program } from "@/lib/types";
import { exaSpend, getExa } from "./exa";
import { applyFacts, ownSite, readFacts } from "./facts";
import { checkNotability, isOfficialHost, NOTABILITY_KINDS, trustedDomains } from "./notability";
import { pickQueries, type CrawlQuery } from "./queries";
import { searchReddit, searchX } from "./sources";

const ExtractSchema = z.object({
  programs: z
    .array(
      z.object({
        name: z.string(),
        org: z.string(),
        type: z.enum(["grant", "fellowship", "accelerator", "venture"]),
        summary: z.string().describe("One or two plain sentences: who it funds and what it gives"),
        amount: z.string().describe('Money line as stated, e.g. "$250K", "Up to €50K", "Varies"'),
        amountUsd: z.number().nullable().describe("Approximate upper bound in USD, null if unknown"),
        equity: z.string().describe('"None" if non-dilutive, else the terms or "Equity"'),
        sectors: z.array(z.enum(SECTORS)).describe("Up to 4 sectors; empty if sector-agnostic"),
        stages: z.array(z.enum(STAGES)).min(1),
        regions: z.array(z.enum(REGIONS)).min(1),
        countries: z
          .array(z.string())
          .describe("ISO 3166-1 alpha-2 codes of the countries applicants must be from or based in, or 'EU' for all member states. Only if the page names them; empty if worldwide or unclear"),
        cadence: z.enum(["rolling", "batch", "rounds", "always"]),
        status: z.enum(["open", "upcoming", "closed"]),
        deadline: z.string().nullable().describe("ISO date YYYY-MM-DD of the current or most recent closing date, if stated (keep it even if it has passed)"),
        opensAt: z
          .string()
          .nullable()
          .describe("ISO date YYYY-MM-DD when the next application window opens, only if the page states it"),
        website: z.string().describe("Official program or fund website (not a news, X or Reddit URL)"),
        applyUrl: z.string().describe("Direct application URL, else the website"),
        requirements: z.array(z.string()).max(6),
        eligibilityNote: z.string().nullable(),
        notability: z
          .enum(NOTABILITY_KINDS)
          .describe(
            "Why founders would know it: government body, major institution/university/foundation, big-tech company, major blockchain ecosystem, established VC (recognisable portfolio), established program (3+ years, known alumni). 'unknown' if none apply.",
          ),
        confidence: z.number().min(0).max(1).describe("How sure you are this is a real, currently relevant program"),
      }),
    )
    .max(6),
});

export type Extracted = z.infer<typeof ExtractSchema>["programs"][number];

export interface Candidate {
  url: string;
  title: string;
  text: string;
  published?: string;
  source: CrawlQuery["source"];
}

export interface CrawlReport {
  discovered: number;
  processed: number;
  added: number;
  updated: number;
  closed: number;
  verified: number;
  log: string[];
  /** New programs that passed every gate this run (with the reason they qualified). */
  accepted: (Program & { notability: string })[];
}

const slugify = (s: string) =>
  s.toLowerCase().normalize("NFKD").replace(/[^\w\s-]/g, "").trim().replace(/[\s_]+/g, "-").replace(/-+/g, "-");

const host = (u: string) => {
  try {
    return new URL(u).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
};

/** Drops cohort / season / year noise: "YC Spring 2027 Batch" → "YC". */
const baseName = (name: string) =>
  name
    .replace(/\(.*?\)/g, " ")
    .replace(/\b(spring|summer|fall|autumn|winter|q[1-4]|h[12])\s*'?\d{2,4}\b/gi, " ")
    .replace(/\b(19|20)\d{2}(\/\d{2,4})?\b/g, " ")
    .replace(/\b(cohort|batch|season|intake|edition|round|call)\s*\d*\b/gi, " ")
    .replace(/\s+/g, " ")
    .trim() || name;

const STOP = new Set(["the", "for", "and", "of", "program", "programme", "fund", "grant", "grants", "startup", "startups", "accelerator", "ventures", "venture", "capital", "partners", "foundation", "flagship", "global"]);
const nameTokens = (s: string) => new Set(s.toLowerCase().replace(/[^a-z0-9 ]/g, " ").split(/\s+/).filter((t) => t.length > 1 && !STOP.has(t)));
/** Same program under a slightly different name, e.g. "500 Global Flagship Accelerator" vs "500 Global Accelerator". */
function sameProgram(a: string, b: string) {
  const A = nameTokens(a);
  const B = nameTokens(b);
  if (!A.size || !B.size) return false;
  let inter = 0;
  for (const t of A) if (B.has(t)) inter++;
  return inter >= 1 && inter / Math.min(A.size, B.size) >= 0.99;
}

/** Programs removed on purpose (ended / defunct). Keep in sync with research/BRIEF.md. */
export const REMOVED = /\b(web3 foundation grants?|rough draft ventures|sequoia arc)\b/i;

const SOCIAL = /(^|\.)(x\.com|twitter\.com|reddit\.com|linkedin\.com|medium\.com|youtube\.com|t\.co)$/;

async function pool<T, R>(items: T[], n: number, fn: (t: T) => Promise<R>): Promise<R[]> {
  const out: R[] = [];
  const queue = [...items];
  await Promise.all(
    Array.from({ length: n }, async () => {
      while (queue.length) out.push(await fn(queue.shift()!));
    }),
  );
  return out;
}

/** Scheduled runs are this far apart. Each one searches the next slice of the query list. */
export const RUN_EVERY_MS = 12 * 3_600_000;

/**
 * News and listing sites announce programs, but founders need the official page.
 * Returns the listing re-read from the organisation's own site, or null if none is found.
 */
export async function fromOfficialSite(e: Extracted, log: string[]): Promise<{ e: Extracted; c: Candidate } | null> {
  const exa = getExa();
  if (!exa) return null;
  const res = await exa.search(`${e.name} ${e.org} official site apply`, {
    numResults: 10,
    contents: { text: { maxCharacters: 6000 } },
  });
  const own = res.results.filter((r) => {
    const h = host(r.url);
    return h && !SOCIAL.test(h) && (isOfficialHost(h) || ownSite(registrableDomain(h), e.name, e.org));
  });
  for (const r of own.slice(0, 3)) {
    const c: Candidate = { url: r.url, title: r.title ?? "", text: (r as { text?: string }).text ?? "", source: "exa" };
    if (c.text.length < 200) continue;
    const match = (await extract(c, log)).find((x) => x.type === e.type && sameProgram(baseName(x.name), baseName(e.name)));
    const site = match && registrableDomain(host(match.website));
    if (match && site === registrableDomain(host(r.url))) {
      const apply = registrableDomain(host(match.applyUrl));
      return { e: { ...match, notability: e.notability, applyUrl: apply ? match.applyUrl : r.url }, c };
    }
  }
  return null;
}

async function discover(queries: CrawlQuery[], log: string[]): Promise<Candidate[]> {
  const exa = getExa();
  if (!exa) log.push("EXA_API_KEY missing — web discovery skipped");
  const since = new Date(Date.now() - 21 * 86_400_000).toISOString();

  const results = await pool(queries, 4, async (q): Promise<Candidate[]> => {
    try {
      if (q.source === "exa") {
        if (!exa) return [];
        const res = await exa.search(q.q, {
          numResults: 8,
          startPublishedDate: since,
          contents: { text: { maxCharacters: 6000 } },
        });
        log.push(`web "${q.q}" → ${res.results.length}`);
        return res.results.map((r) => ({
          url: r.url,
          title: r.title ?? "",
          text: (r as { text?: string }).text ?? "",
          published: r.publishedDate ?? undefined,
          source: "exa",
        }));
      }
      const hits = q.source === "x" ? await searchX(q.q) : await searchReddit(q.q);
      log.push(`${q.source} "${q.q}" → ${hits.length}`);
      return hits.map((h) => ({ ...h, source: q.source }));
    } catch (err) {
      log.push(`${q.source} error "${q.q}": ${(err as Error).message}`);
      return [];
    }
  });
  const seen = new Set<string>();
  return results.flat().filter((c) => c.text.length > 200 && !seen.has(c.url) && seen.add(c.url));
}

export async function extract(c: Candidate, log: string[]): Promise<Extracted[]> {
  const model = getModel("fast");
  if (!model) return [];
  try {
    const { output } = await generateText({
      model,
      output: Output.object({ schema: ExtractSchema }),
      system:
        "You extract startup funding programs (grants, fellowships, accelerators, VC funds) from web pages, tweets and Reddit posts. Only include programs founders can actually apply to or pitch, with an official website. Only include well-known, reputable programs: run by a government body, a major institution or foundation, a big tech company, a major blockchain ecosystem, an established VC firm with a recognisable portfolio, or an accelerator/fellowship with a multi-year track record. Skip obscure or brand-new programs, small or new crypto tokens, one-off hackathons/buildathons/pitch events, programs limited to one university's own students or staff, pay-to-apply schemes, loans or tax credits, generic advice, job posts, events without funding, and anything discontinued for good. Programs whose current round has closed but that run again (annual calls, cohorts) ARE included, with status 'closed', the last deadline, and the next opening date if stated. Never guess URLs: use ones present in the text. Return an empty list when unsure.",
      prompt: `Today: ${new Date().toISOString().slice(0, 10)}\nSource: ${c.source}\nURL: ${c.url}\nPublished: ${c.published ?? "unknown"}\nTitle: ${c.title}\n\n${c.text.slice(0, 6000)}`,
      abortSignal: AbortSignal.timeout(25_000),
      maxRetries: 1,
    });
    return output.programs;
  } catch (err) {
    log.push(`extract failed for ${c.url}: ${(err as Error).message.slice(0, 160)}`);
    return [];
  }
}

export async function reachable(url: string) {
  try {
    const page = await safeFetchPage(url, { timeoutMs: 8000, maxBytes: 200_000 });
    return page.status < 400 || page.status === 403 || page.status === 429;
  } catch {
    return false;
  }
}

/** Application form tools that programs use instead of a page of their own. */
const FORM_HOST = /(^|\.)(typeform\.com|airtable\.com|forms\.gle|docs\.google\.com|tally\.so|jotform\.com|fillout\.com|paperform\.co|hsforms\.com|forms\.office\.com|submittable\.com|smapply\.(io|org)|f6s\.com|gust\.com|awardsplatform\.com|fluxx\.io|bit\.ly)$/;

export function toProgram(e: Extracted, c: Candidate, today: string): Program {
  // A closing date still ahead means the round is running, unless it has a later opening date.
  const running = !!e.deadline && /^\d{4}-\d{2}-\d{2}$/.test(e.deadline) && e.deadline >= today && !(e.opensAt && e.opensAt > today);
  const applyHost = host(e.applyUrl);
  // Job boards and news sites are not where founders apply.
  const applyUrl = FORM_HOST.test(applyHost) || registrableDomain(applyHost) === registrableDomain(host(e.website))
    || ownSite(registrableDomain(applyHost), e.name, e.org) ? e.applyUrl : e.website;
  return {
    slug: slugify(baseName(e.name)),
    name: baseName(e.name),
    org: e.org || e.name,
    type: e.type,
    summary: e.summary,
    amount: e.amount || "Varies",
    amountUsd: e.amountUsd ?? undefined,
    equity: e.equity || (e.type === "grant" || e.type === "fellowship" ? "None" : "Equity"),
    sectors: [...new Set(e.sectors)].slice(0, 4),
    stages: e.stages,
    regions: e.regions,
    places: cleanPlaces(e.countries),
    cadence: e.cadence,
    status: running ? "open" : e.status,
    deadline: e.deadline,
    opensAt: e.opensAt && /^\d{4}-\d{2}-\d{2}$/.test(e.opensAt) ? e.opensAt : null,
    website: e.website,
    applyUrl,
    contacts: [{ label: "Website", url: e.website }],
    requirements: e.requirements.length ? e.requirements : ["See the official page for requirements"],
    perks: [],
    eligibilityNote: e.eligibilityNote ?? undefined,
    source: c.source === "exa" ? "web" : c.source,
    sourceUrl: c.url,
    lastVerified: today,
    addedAt: today,
  };
}

const CLOSED_RE =
  /applications (?:are |have )?(?:now )?closed|no longer accepting applications|not currently accepting applications|applications for .{0,40} have closed|program (?:has )?(?:ended|been discontinued)/i;
/** Expired program domains get bought by casinos and parking pages. */
const HIJACKED_RE =
  /\b(online casino|casino bonus|slot (?:gacor|online)|judi online|sportsbook|betting odds|this domain (?:is|may be) for sale|buy this domain|domain is parked)\b/i;
const OPEN_RE = /applications (?:are )?(?:now )?open|apply now|now accepting applications|accepting applications/i;

const pageText = (html: string) =>
  html.replace(/<(script|style|noscript|svg)\b[^>]*>[\s\S]*?<\/\1>/gi, " ").replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;|&#160;/g, " ").replace(/&amp;/g, "&").replace(/&(?:rsquo|#8217|#39);/g, "’").replace(/&(?:ndash|#8211);/g, "–")
    .replace(/&pound;/g, "£").replace(/&euro;/g, "€").replace(/\s+/g, " ").trim();
const BLOCKED_RE = /checking your browser|verify you are human|enable javascript/i;

/** Re-checks the least recently verified listings and refreshes their status, dates and missing amounts. */
async function verifyListings(existing: Program[], count: number, log: string[], runIndex: number, stopAt: number) {
  const sql = getSql();
  if (!sql) return { verified: 0, closed: 0, refreshed: 0 };
  const today = new Date().toISOString().slice(0, 10);
  const exa = getExa();
  let exaReads = 25; // pages that block us or need a browser to show their text
  // Rotate some slots so persistent network failures cannot starve the queue.
  const all = uniquePrograms(existing);
  const offset = (runIndex * count) % Math.max(1, all.length);
  const rotated = [...all.slice(offset), ...all.slice(0, offset)];
  const priority = new Set(rotated.slice(0, Math.floor(count / 4)));
  const targets = rotated.sort((a, b) => Number(priority.has(b)) - Number(priority.has(a))
    || a.lastVerified.localeCompare(b.lastVerified)).slice(0, count);
  let closed = 0;
  let verified = 0;
  let refreshed = 0;
  await pool(targets, 8, async (p) => {
    if (Date.now() > stopAt) return;
    let status = p.status;
    let next = p;
    let changes: string[] = [];
    try {
      const page = await safeFetchPage(p.applyUrl, { timeoutMs: 8000, maxBytes: 700_000 }).catch(() => null);
      let text = page ? pageText(page.html) : "";
      const missing = page?.status === 404 || page?.status === 410;
      if (!missing && (page?.status !== 200 || text.length < 400 || BLOCKED_RE.test(text.slice(0, 1500)))) {
        const read = exa && exaReads-- > 0
          ? await exa.read(p.applyUrl).catch(() => null) : null;
        text = (read?.results[0] as { text?: string } | undefined)?.text ?? "";
        if (text.length < 200) {
          log.push(`could not verify ${p.slug} (${page ? `HTTP ${page.status}` : "no response"})`);
          return;
        }
      }
      if (missing) {
        if (p.applyUrl !== p.website) {
          log.push(`check application link: ${p.slug} (HTTP ${page?.status})`);
          return;
        }
        status = "closed";
      } else if (HIJACKED_RE.test(text)) {
        status = "closed";
        log.push(`hijacked domain, delisted: ${p.name} (${p.applyUrl})`);
      } else {
        const facts = await readFacts(p, text, today).catch(() => null);
        const checked = facts && applyFacts(p, facts, text, today);
        if (checked) ({ program: next, changes } = checked);
        // Page wording like "Apply now" decides only when the AI check could not run.
        if (checked) status = checked.status ?? status;
        else if (CLOSED_RE.test(text) && !OPEN_RE.test(text)) status = "closed";
        else if (OPEN_RE.test(text) && p.status !== "open" && (!next.opensAt || next.opensAt <= today)) status = "open";
        // Funds that invest all year have no rounds to close.
        if (p.type === "venture" && p.cadence !== "batch" && p.cadence !== "rounds" && status !== "open") status = p.status;
      }
    } catch {
      log.push(`could not reach ${p.slug}`);
      return; // network blip — leave as is, retry next run
    }
    if (next.deadline && next.deadline < today && next.cadence !== "rolling") status = "closed";
    if (status !== p.status) changes.push(`status ${p.status} → ${status}`);
    if (status === "closed" && p.status !== "closed") closed++;
    // A later date than the seed's tells mergeProgram that these facts are newer.
    const data = { ...next, status, ...(next !== p && changes.length ? { lastVerified: today } : {}) };
    await sql`
      insert into programs (slug, data, type, status, source, source_url, confidence, published, last_verified)
      values (${p.slug}, ${JSON.stringify(data)}, ${p.type}, ${status}, ${p.source}, ${p.sourceUrl ?? null}, 1, true, now())
      on conflict (slug) do update set status = excluded.status, last_verified = now(), updated_at = now(),
        data = case when ${changes.length > 0} then excluded.data else programs.data end
    `;
    if (changes.length) {
      refreshed++;
      log.push(`updated ${p.slug}: ${changes.join("; ")}`);
    }
    verified++;
  });
  log.push(`verified ${verified} of ${targets.length} listings, ${refreshed} updated, ${closed} newly closed`);
  return { verified, closed, refreshed };
}

export async function runCrawl({
  maxPages = 30,
  verify = 25,
  runIndex,
  budgetMs = 240_000,
}: { maxPages?: number; verify?: number; runIndex?: number; budgetMs?: number } = {}): Promise<CrawlReport> {
  const log: string[] = [];
  const stopAt = Date.now() + budgetMs;
  exaSpend.usd = 0;
  const started = new Date().toISOString();
  const sql = getSql();
  const today = new Date().toISOString().slice(0, 10);
  const idx = runIndex ?? Math.floor(Date.now() / RUN_EVERY_MS);

  // Existing index = curated seed + whatever the database already holds.
  const dbRows = sql
    ? ((await sql`select data, status, last_verified, published from programs`) as {
        published: boolean;
        data: Program;
        status: Program["status"];
        last_verified: string;
      }[])
    : [];
  const existing = new Map<string, Program>(uniquePrograms(SEED_PROGRAMS).map((p) => [p.slug, p]));
  for (const r of dbRows) {
    existing.set(r.data.slug, mergeProgram(existing.get(r.data.slug), r.data, r.status, r.last_verified));
  }
  const unpublished = new Set(dbRows.filter((r) => !r.published).map((r) => r.data.slug));
  // Only sites the organisation runs count: a news page listed by mistake must not vouch for the next one.
  const trusted = trustedDomains([...existing.values()].filter((p) => !unpublished.has(p.slug)
    && (p.source === "curated" || ownSite(registrableDomain(host(p.website)), p.name, p.org))).map((p) => p.website));
  const knownApply = new Set([...existing.values()].map((p) => `${host(p.applyUrl)}${new URL(p.applyUrl).pathname}`.replace(/\/$/, "")));

  // 1. Discover.
  let candidates = maxPages > 0 && getModel("fast") ? await discover(pickQueries(idx), log) : [];
  const discovered = candidates.length;

  // 2. Skip URLs processed before.
  if (sql && candidates.length) {
    const urls = candidates.map((c) => c.url);
    const seen = (await sql`select url from crawl_seen where url = any(${urls})`) as { url: string }[];
    const seenSet = new Set(seen.map((s) => s.url));
    candidates = candidates.filter((c) => !seenSet.has(c.url));
  }
  candidates = candidates.slice(0, maxPages);

  // 3. Extract → 4. dedupe → 5. save.
  let added = 0;
  let updated = 0;
  const accepted: CrawlReport["accepted"] = [];
  if (!getModel("fast")) log.push("No AI model configured — extraction skipped");
  const extractBy = Date.now() + budgetMs / 3;
  const extracted = (await pool(candidates, 6, async (c) => Date.now() > extractBy ? null : { c, items: await extract(c, log) }))
    .filter((x) => x !== null);

  const postponed = new Set<string>();
  for (const { c: found, items } of extracted) {
    for (const first of items) {
      if (Date.now() > stopAt - budgetMs / 3) {
        postponed.add(found.url); // out of time: leave it for a later run
        break;
      }
      let e = first;
      let c = found;
      if (e.confidence < 0.6 || !e.website) continue;
      const site = registrableDomain(host(e.website));
      let official = isOfficialHost(host(e.website)) || trusted.has(site) || ownSite(site, e.name, e.org);
      const known = existing.has(programId(slugify(baseName(e.name))));
      if (!official && !known) {
        const better = await fromOfficialSite(e, log).catch(() => null);
        if (better) ({ e, c } = better);
        official = !!better;
      }
      if (SOCIAL.test(host(e.website))) continue;
      const p = toProgram(e, c, today);
      let applyKey = "";
      try {
        applyKey = `${host(p.applyUrl)}${new URL(p.applyUrl).pathname}`.replace(/\/$/, "");
      } catch {
        continue;
      }
      const pDomain = registrableDomain(host(p.website));
      const dupe =
        existing.get(programId(p.slug)) ??
        [...existing.values()].find((x) => x.type === p.type && registrableDomain(host(x.website)) === pDomain && sameProgram(x.name, p.name));
      if (dupe) {
        // Known program: refresh status / deadline if the new source has fresher info.
        if (sql && e.confidence >= 0.85 && registrableDomain(host(c.url)) === registrableDomain(host(dupe.website)) &&
            (dupe.status !== p.status || (p.deadline && dupe.deadline !== p.deadline))) {
          const refreshed = { ...dupe, status: p.status, deadline: p.deadline ?? dupe.deadline, lastVerified: started };
          await sql`
            insert into programs (slug, data, type, status, source, source_url, confidence, published, last_verified)
            values (${dupe.slug}, ${JSON.stringify(refreshed)}, ${dupe.type}, ${p.status}, ${dupe.source}, ${c.url}, ${e.confidence}, true, now())
            on conflict (slug) do update set status = excluded.status, data = excluded.data, last_verified = now(), updated_at = now()
          `;
          existing.set(dupe.slug, refreshed);
          updated++;
        }
        continue;
      }
      if (knownApply.has(applyKey)) continue;
      if (REMOVED.test(p.name)) continue; // deliberately delisted — don't let the crawler bring it back
      if (!(await reachable(p.applyUrl))) {
        log.push(`unreachable, skipped: ${p.name} (${p.applyUrl})`);
        continue;
      }
      // Quality gate: only programs with an official or independently corroborated footprint go live.
      const notable = official
        ? await checkNotability({ name: e.name, org: p.org, website: p.website, notability: e.notability, summary: p.summary }, trusted)
        : { ok: false, reason: `no official site found, only ${host(p.website)}` };
      // Ended rounds of recurring programs are listed too (shown as "Ended").
      const published = notable.ok && e.confidence >= 0.75 && (p.status !== "closed" || p.cadence !== "rolling");
      if (sql) {
        await sql`
          insert into programs (slug, data, type, status, source, source_url, confidence, published)
          values (${p.slug}, ${JSON.stringify(p)}, ${p.type}, ${p.status}, ${p.source}, ${c.url}, ${e.confidence}, ${published})
          on conflict (slug) do nothing
        `;
      }
      existing.set(p.slug, p);
      if (published) accepted.push({ ...p, notability: notable.reason });
      knownApply.add(applyKey);
      added++;
      log.push(`${published ? "added" : "pending review"}: ${p.name} [${p.type}] from ${c.source} — ${notable.reason}`);
    }
  }

  if (sql && candidates.length) {
    for (const { c, items } of extracted) {
      if (postponed.has(c.url)) continue;
      await sql`insert into crawl_seen (url, verdict) values (${c.url}, ${items.length ? "program" : "none"}) on conflict (url) do nothing`;
    }
  }

  // 6. Re-verify existing listings.
  const { verified, closed, refreshed } = await verifyListings([...existing.values()].filter((p) => !unpublished.has(p.slug)), verify, log, idx, stopAt);
  updated += refreshed;
  log.push(`Exa cost $${exaSpend.usd.toFixed(3)}`);

  const report: CrawlReport = { discovered, processed: candidates.length, added, updated, closed, verified, log, accepted };
  if (sql) {
    await sql`
      insert into crawl_runs (started_at, finished_at, discovered, added, updated, closed, log)
      values (${started}, now(), ${discovered}, ${added}, ${updated}, ${closed}, ${JSON.stringify(log)})
    `;
  }
  return report;
}
