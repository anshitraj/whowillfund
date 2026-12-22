import { cacheLife, cacheTag } from "next/cache";
import { SEED_PROGRAMS } from "@/data/programs";
import { withPitchRoute } from "@/data/venture-intake";
import { COUNTRIES, placesOf, programsIn, reach } from "./countries";
import { hasPartnerPerks } from "./program-details";
import { contactOptions } from "./program-contacts";
import { getSql } from "@/lib/db";
import { programPhase } from "./deadline";
import { mergeProgram, programId, uniquePrograms } from "./program-identity";
import { inScope, type Scope } from "./scope";
import { PROGRAM_TYPES, type Program, type ProgramCard, type ProgramType } from "@/lib/types";

export const PROGRAMS_TAG = "programs";

async function loadFromDatabase() {
  const sql = getSql();
  if (!sql) return [];
  try {
    const rows = (await sql`
      select data, status, last_verified
      from programs
      where published = true
    `) as { data: Program; status: Program["status"]; last_verified: string }[];
    return rows;
  } catch (err) {
    console.error("[programs] database read failed, using seed only", err);
    return [];
  }
}

const TYPE_ORDER = { grant: 0, fellowship: 1, accelerator: 2, venture: 3 } as const;

/** Curated seed merged with crawler-discovered programs. Cached for an hour. */
export async function getAllPrograms(): Promise<Program[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(PROGRAMS_TAG);

  const bySlug = new Map<string, Program>();
  for (const p of SEED_PROGRAMS) bySlug.set(p.slug, p);
  for (const { data, status, last_verified } of await loadFromDatabase()) {
    const p = mergeProgram(bySlug.get(data.slug), data, status, last_verified);
    bySlug.set(p.slug, withPitchRoute(p));
  }

  return uniquePrograms([...bySlug.values()]).sort(
    (a, b) =>
      Number(a.status === "closed") - Number(b.status === "closed") ||
      TYPE_ORDER[a.type] - TYPE_ORDER[b.type] ||
      (b.amountUsd ?? 0) - (a.amountUsd ?? 0) ||
      a.name.localeCompare(b.name),
  );
}

export async function getProgram(slug: string): Promise<Program | undefined> {
  "use cache";
  cacheLife("hours");
  cacheTag(PROGRAMS_TAG);
  const id = programId(slug);
  return (await getAllPrograms()).find((p) => p.slug === id);
}

export function toCard(p: Program): ProgramCard {
  return {
    slug: p.slug,
    name: p.name,
    contactOptions: contactOptions(p),
    org: p.org,
    type: p.type,
    summary: p.summary,
    amount: p.amount,
    amountUsd: p.amountUsd,
    equity: p.equity,
    sectors: p.sectors,
    stages: p.stages,
    regions: p.regions,
    places: p.places,
    audience: p.audience,
    eligibilityNote: p.eligibilityNote,
    requirements: p.requirements,
    hasPartnerPerks: hasPartnerPerks(p) || undefined,
    cadence: p.cadence,
    status: p.status,
    deadline: p.deadline,
    opensAt: p.opensAt ?? null,
    website: p.website,
    applyUrl: p.applyUrl,
    addedAt: p.addedAt,
  };
}

export async function getProgramCards(): Promise<ProgramCard[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(PROGRAMS_TAG);
  return (await getAllPrograms()).map(toCard);
}

/** The first page of a list and its totals. The browser fetches the rest, so pages stay small. */
export async function getListPreview(scope: Scope) {
  "use cache";
  cacheLife("hours");
  cacheTag(PROGRAMS_TAG);
  const cards = inScope(await getProgramCards(), scope);
  const now = new Date();
  const ended = (c: ProgramCard) => Number(programPhase(c, now).phase === "ended");
  return {
    first: [...cards].sort((a, b) => ended(a) - ended(b)).slice(0, 24),
    total: cards.length,
    counts: Object.fromEntries(
      PROGRAM_TYPES.map((type) => [type, cards.filter((c) => c.type === type).length]),
    ) as Record<ProgramType, number>,
  };
}

/** Countries with a program of their own or their region's. Those with the most of their own come first. */
export async function getCountryStats() {
  "use cache";
  cacheLife("hours");
  cacheTag(PROGRAMS_TAG);
  const all = await getAllPrograms();
  return {
    worldwide: all.filter((p) => placesOf(p).includes("global")).length,
    countries: Object.entries(COUNTRIES)
      .map(([code, name]) => {
        const programs = programsIn(all, code);
        return { code, name, count: programs.length, own: programs.filter((p) => reach(p, code) === 0).length };
      })
      .filter((c) => c.count > 0)
      .sort((a, b) => b.own - a.own || b.count - a.count || a.name.localeCompare(b.name, "en")),
  };
}

export async function getIndexStats() {
  "use cache";
  cacheLife("hours");
  cacheTag(PROGRAMS_TAG);
  const all = await getAllPrograms();
  const open = all.filter((p) => p.status !== "closed");
  const latest = all.reduce((m, p) => (p.lastVerified > m ? p.lastVerified : m), "");
  return {
    total: all.length,
    open: open.length,
    grants: all.filter((p) => p.type === "grant").length,
    fellowships: all.filter((p) => p.type === "fellowship").length,
    accelerators: all.filter((p) => p.type === "accelerator").length,
    venture: all.filter((p) => p.type === "venture").length,
    lastVerified: latest,
  };
}
