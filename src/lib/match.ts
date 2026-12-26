import { programPhase } from "./deadline";
import { estimateChance, type Chance } from "./odds";
import { programId } from "./program-identity";
import {
  AUDIENCE_LABEL,
  REGION_LABEL,
  SECTOR_LABEL,
  STAGE_LABEL,
  type Audience,
  type ProgramCard,
  type StartupProfile,
} from "@/lib/types";

export interface Match {
  card: ProgramCard;
  score: number;
  reasons: string[];
  warnings: string[];
  /** Estimated chance of getting in, from the program's acceptance rate and this fit. */
  chance: Chance;
}

/** Audiences that restrict who may apply (vs. "solo" which only widens it). */
const RESTRICTIVE: Audience[] = [
  "students",
  "young",
  "women",
  "researchers",
  "nonprofit",
  "repeat-founders",
  "underrepresented",
  "open-source",
];

/** Accelerators that take any sector from any country. Founders expect to see them whenever their stage fits. */
export const OPEN_TO_ALL = ["y-combinator", "techstars", "500-global-accelerator", "antler"];
/** General programs score below specialists, so they start no lower than this place. */
const OPEN_TO_ALL_PLACE = 6;

const MOVE = /\brelocat(?:e|ing)\b|\bsetting up operations in\b|\bmust incorporate a company in\b/i;

// A sector tag may describe one use case of a program with a narrower mandate.
export function fitsMandate(card: ProgramCard, sectors: StartupProfile["sectors"]) {
  if (card.sectors.length && !card.sectors.some((s) => sectors.includes(s))) return false;
  if (card.sectors[0] === "web3" && !sectors.includes("web3")) return false;
  if (!sectors.includes("ai") && card.requirements?.some((r) =>
    /must be an AI-native startup|^building (?:next-generation |frontier )?AI (?:software|solutions|products)/i.test(r)))
    return false;
  if (card.sectors[0] === "open-source" && !sectors.includes("open-source") &&
      /open[- ]source (?:project|maintainer|dependenc)/i.test([card.summary, ...(card.requirements ?? [])].join(" ")))
    return false;
  // "Consumer" alone is not evidence that a product fits a games fund.
  if (card.sectors[0] === "gaming" && /\b(?:gaming|esports|video games)\b/i.test(card.summary) &&
      !card.sectors.some((s) => s !== "consumer" && sectors.includes(s)))
    return false;
  if (card.sectors[0] === "climate" && !sectors.includes("climate") && /climate|decarbon/i.test(card.name))
    return false;
  const text = [card.name, card.summary, card.eligibilityNote, ...(card.requirements ?? [])].join(" ");
  if (
    !sectors.includes("web3") &&
    /\b(?:blockchain|on[- ]?chain|smart contracts?|defi|ethereum|bitcoin|aleo|solana|web3|crypto)\b/i.test(text) &&
    (card.type === "grant" || card.sectors.length === 0)
  )
    return false;
  return true;
}

export function matchPrograms(profile: StartupProfile, cards: ProgramCard[], now: Date | null = null): Match[] {
  const out: Match[] = [];
  const rank = profile.ranked && new Map([...new Set(profile.ranked.map(programId))].map((slug, i) => [slug, i]));
  const sectors =
    profile.audience.includes("open-source") && !profile.sectors.includes("open-source")
      ? [...profile.sectors, "open-source" as const]
      : profile.sectors;

  for (const card of cards) {
    if (rank && !rank.has(programId(card.slug))) continue;
    if (profile.domain && card.website.replace(/^https?:\/\/(?:www\.)?/i, "").split("/")[0] === profile.domain) continue;
    if (card.slug === "workers-launchpad" && !/\bcloudflare\b/i.test(profile.oneLiner)) continue;
    const phase = programPhase(card, now);
    if (phase.phase === "ended" || (!now && card.status === "closed")) continue;
    if (!card.stages.includes(profile.stage) || !fitsMandate(card, sectors)) continue;
    // A nonprofit cannot sell shares to a venture fund.
    if (profile.audience.includes("nonprofit") && !card.audience?.includes("nonprofit") &&
      (card.type === "venture" || (card.type === "accelerator" && card.equity !== "None"))) continue;
    const reasons = [`Backs ${STAGE_LABEL[profile.stage].toLowerCase()} companies`];
    const warnings: string[] = [];
    if (profile.sectors[0] !== "ai" && card.requirements?.some((r) => /must be an AI-native startup/i.test(r)))
      warnings.push("Requires an AI-native product");
    if (card.slug === "microsoft-foss-fund") warnings.push("Requires a Microsoft employee nomination");
    if (card.slug === "sovereign-tech-fund") warnings.push("For open digital infrastructure maintenance");
    if (MOVE.test([card.eligibilityNote, ...(card.requirements ?? [])].join(" "))) warnings.push("Requires moving or setting up locally");
    let score = 40;

    // Sector — sector-specific programs must overlap.
    if (card.sectors.length === 0) {
      score += 14;
      reasons.push("Sector-agnostic");
    } else {
      const overlap = card.sectors.filter((s) => sectors.includes(s));
      score += 22 + (overlap.length - 1) * 8;
      if (overlap.includes(profile.sectors[0])) score += 7;
      if (overlap.includes(card.sectors[0])) score += 6;
      reasons.push(
        `Focus on ${overlap
          .slice(0, 2)
          .map((s) => SECTOR_LABEL[s])
          .join(" & ")}`,
      );
    }

    // Region.
    if (card.regions.includes(profile.region) && profile.region !== "global") {
      score += 20;
      reasons.push(`Open to ${REGION_LABEL[profile.region]}`);
    } else if (card.regions.includes("global")) {
      score += 10;
    } else if (profile.region === "global") {
      warnings.push(`Only ${card.regions.map((r) => REGION_LABEL[r]).join(", ")}`);
    } else {
      continue;
    }

    // Audience restrictions.
    const restricted = (card.audience ?? []).filter((a) => RESTRICTIVE.includes(a));
    if (restricted.length) {
      const fits = restricted.find((a) => profile.audience.includes(a) || (a === "open-source" && sectors.includes(a)));
      if (!fits) continue;
      score += 12;
      reasons.push(`For ${AUDIENCE_LABEL[fits].toLowerCase()}`);
    }

    if (
      !profile.audience.includes("students") &&
      /(?:only|restricted to|for) (?:graduating )?students\b/i.test(card.eligibilityNote ?? "")
    )
      continue;
    if (
      !profile.audience.includes("women") &&
      /(?:women|female)[ -](?:led|founded|co-founded|founders)/i.test(card.summary)
    )
      continue;

    // Type fit by stage: non-dilutive money matters most very early.
    const early = profile.stage === "idea" || profile.stage === "pre-seed";
    if (early && (card.type === "grant" || card.type === "fellowship")) score += 6;
    if (early && card.type === "accelerator") score += 8;
    if (!early && card.type === "venture") score += 6;
    if (card.equity === "None") reasons.push("Non-dilutive");

    if (card.cadence === "rolling" || card.cadence === "always") score += 3;
    if (card.amountUsd) score += Math.min(8, Math.log10(card.amountUsd) - 2);

    if (phase.phase === "upcoming") warnings.unshift(phase.text);
    out.push({
      card,
      score: Math.round(score) - warnings.length * 20,
      reasons,
      warnings,
      chance: estimateChance(card, score, warnings.length),
    });
  }
  if (rank) out.sort((a, b) => rank.get(programId(a.card.slug))! - rank.get(programId(b.card.slug))!);
  else out.sort((a, b) => b.score - a.score || a.card.name.localeCompare(b.card.name));
  const seen = new Set<string>();
  const unique = out.filter(({ card }) => {
    const key = programId(card.slug);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  const late = unique
    .slice(OPEN_TO_ALL_PLACE)
    .filter((m) => OPEN_TO_ALL.includes(programId(m.card.slug)) && !m.warnings.length)
    .sort((a, b) => OPEN_TO_ALL.indexOf(programId(a.card.slug)) - OPEN_TO_ALL.indexOf(programId(b.card.slug)));
  const rest = unique.filter((m) => !late.includes(m));
  return [...rest.slice(0, OPEN_TO_ALL_PLACE), ...late, ...rest.slice(OPEN_TO_ALL_PLACE)];
}

/**
 * Splits everything the startup may apply to into matches and looser fits: programs left out of its
 * ranking or, when it has none, programs with a warning.
 */
export function splitMatches(profile: StartupProfile, cards: ProgramCard[], now: Date | null = null) {
  const all = matchPrograms({ ...profile, ranked: undefined }, cards, now);
  if (!profile.ranked) {
    const clear = all.filter((m) => !m.warnings.length);
    return clear.length ? { matches: clear, useful: all.filter((m) => m.warnings.length) } : { matches: all, useful: [] };
  }
  const matches = matchPrograms(profile, cards, now);
  const shown = new Set(matches.map((m) => programId(m.card.slug)));
  return { matches, useful: all.filter((m) => !shown.has(programId(m.card.slug))) };
}

export function topPicks(matches: Match[], n = 3): Match[] {
  return matches.filter((m) => !m.warnings.length).slice(0, n);
}
