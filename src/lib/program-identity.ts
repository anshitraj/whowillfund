import type { Program } from "./types";

// These are alternate names for one application, not all programs from one org.
// Retain the old URLs and include historical slugs when checking draft ownership.
const aliases = new Map([
  ["elemental-excelerator-program", "elemental-impact"],
  ["biotechnology-ignition-grant-scheme", "birac-big-biotechnology-ignition-grant"],
  ["industrial-research-assistance-program", "nrc-irap"],
  ["surge-accelerator", "peak-xv-surge"],
  ["surge-by-peak-xv", "peak-xv-surge"],
  ["z-fellows-programme", "z-fellows"],
  ["aleo-network-foundation-developer-grants", "aleo-developer-grants-program"],
  ["sequoia-open-source-fellowship", "oss-fellowship"],
  ["idea-grant", "ksum-idea-grant"],
  ["innovativa-startups", "innovative-startups"],
  ["the-startup-fund", "startup-fund-pre-seed-seed-and-round-a-programs"],
  ["tony-elumelu-foundation-entrepreneurship-programme", "tony-elumelu-foundation-programme"],
  ["bgv-programme", "bethnal-green-ventures-tech-for-good-programme"],
  ["startupwise-guys-flagship-accelerator-programme", "startup-wise-guys-flagship-accelerator"],
  ["world-food-programme-innovation-accelerator", "wfp-innovation-accelerator"],
  ["anthology-fund", "menlo-anthology-fund"],
  ["forum-ventures-accelerator-fund", "forum-ventures-b2b-accelerator"],
  ["dow-dod-sbirsttr-program", "defense-sbirsttr"],
  ["reach-capital-venture-fund", "reach-capital"],
  ["kaust-university", "kaust-innovation-ventures"],
  ["the-bridge", "ef-the-bridge-residency"],
  ["physical-ai-fellowship", "massrobotics-physical-ai-fellowship"],
  ["qualcomm-make-in-africa-startup-mentorship-program", "qualcomm-make-in-africa"],
  ["the-continuum-ocean-enterprise-studio-and-incubator", "seaworthy-ocean-enterprise-studio-incubator"],
  ["substance-first-check-partnership", "substance-first-check"],
]);

export const programId = (slug: string) => aliases.get(slug) ?? slug;

export function programKeys(slug: string) {
  const id = programId(slug);
  return [id, ...Array.from(aliases).filter(([, target]) => target === id).map(([key]) => key)];
}

export function uniquePrograms<T extends { slug: string }>(programs: T[]) {
  const byId = new Map<string, T>();
  for (const p of programs) {
    const key = programId(p.slug);
    if (p.slug === key || !byId.has(key)) byId.set(key, p);
  }
  return [...byId.values()];
}

// A status check saves a snapshot. It must not roll back editorial changes to
// a listing, or replace a corrected deadline unless a newer one was extracted.
export function mergeProgram(seed: Program | undefined, snapshot: Program, status: Program["status"], verified: string) {
  const date = new Date(verified).toISOString().slice(0, 10);
  if (!seed) return { ...snapshot, status, lastVerified: date };
  if (seed.lastVerified > date) return seed;
  if (snapshot.lastVerified <= seed.lastVerified) return { ...seed, status, lastVerified: date };
  // The crawler fills an amount only where the listing had none.
  const amount = !/\d/.test(seed.amount) && /\d/.test(snapshot.amount ?? "") && { amount: snapshot.amount, amountUsd: snapshot.amountUsd };
  return {
    ...seed, ...amount, status, lastVerified: date,
    deadline: snapshot.deadline ?? seed.deadline, opensAt: snapshot.opensAt ?? seed.opensAt,
  };
}
