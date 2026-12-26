import { PUBLISHED_RATES } from "@/data/acceptance-rates";
import { programId } from "./program-identity";
import type { ProgramCard } from "./types";

export type ChanceLabel = "Long shot" | "Competitive" | "Fair chance" | "Good chance";

export interface Chance {
  /** Estimated chance for this startup, in percent. */
  pct: number;
  label: ChanceLabel;
  /** The program's own acceptance rate the estimate starts from. */
  basePct: number;
  basis: "published" | "typical";
  /** Plain-language line on where the base rate comes from. */
  explain: string;
  source?: string;
}

/**
 * Typical acceptance rates by kind of program, from the published rates in data/acceptance-rates
 * (medians of each group). Used when a program publishes no rate of its own.
 */
const TYPICAL = {
  accelerator: 4,
  fellowship: 1.5,
  venture: 1,
  governmentGrant: 8,
  cryptoGrant: 10,
  grant: 8,
} as const;

const CRYPTO = /\b(?:blockchain|on[- ]?chain|web3|crypto|defi|dao|protocol|foundation grants?|ecosystem)\b/i;

function typical(card: ProgramCard): { pct: number; kind: string } {
  if (card.type === "grant") {
    if (card.sectors.includes("web3") || CRYPTO.test(`${card.name} ${card.org}`))
      return { pct: TYPICAL.cryptoGrant, kind: "ecosystem grants" };
    return { pct: TYPICAL.governmentGrant, kind: "grants like this" };
  }
  if (card.type === "fellowship") return { pct: TYPICAL.fellowship, kind: "fellowships" };
  if (card.type === "venture") return { pct: TYPICAL.venture, kind: "open applications to VC funds" };
  return { pct: TYPICAL.accelerator, kind: "accelerators" };
}

export function chanceLabel(pct: number): ChanceLabel {
  if (pct < 2) return "Long shot";
  if (pct < 8) return "Competitive";
  if (pct < 20) return "Fair chance";
  return "Good chance";
}

/** Rounds to a figure a founder can read: 0.3%, 1.4%, 6%, 25%. */
export function formatPct(pct: number) {
  if (pct < 1) return `${Math.max(0.1, Math.round(pct * 10) / 10)}%`;
  if (pct < 10) return `${Math.round(pct * 10) / 10}%`.replace(".0%", "%");
  return `${Math.round(pct)}%`;
}

/**
 * Chance that a startup gets in, from the program's acceptance rate adjusted by how closely the startup
 * fits the program's mandate. Fit only shifts the odds within a narrow band: the published rate already
 * counts the applicants who fit, and quality of the application matters more than any tag.
 *
 * @param score the match score from matchPrograms (about 50 for a loose fit, 110+ for a tight one)
 * @param warnings how many caveats the match carries
 */
export function estimateChance(card: ProgramCard, score: number, warnings = 0): Chance {
  const published = PUBLISHED_RATES[programId(card.slug)] ?? PUBLISHED_RATES[card.slug];
  const base = published ? { pct: published.pct, kind: "" } : typical(card);
  const fit = Math.min(1, Math.max(0, (score - 60) / 50));
  let pct = base.pct * (0.6 + 0.9 * fit);
  if (warnings) pct *= 0.5;
  pct = Math.min(pct, base.pct * 3, 60);
  const explain = published
    ? `${card.name} accepts about ${formatPct(published.pct)} of applicants (${published.period})${
        published.note ? `. ${published.note}` : ""
      }`
    : `About ${formatPct(base.pct)} of applicants get into ${base.kind}; this program publishes no rate`;
  return {
    pct,
    label: chanceLabel(pct),
    basePct: base.pct,
    basis: published ? "published" : "typical",
    explain,
    source: published?.source,
  };
}
