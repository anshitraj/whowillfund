export interface CrawlQuery {
  q: string;
  source: "exa" | "x" | "reddit";
}

const WEB: string[] = [
  "startup grant program now accepting applications",
  "accelerator applications open for next cohort of startups",
  "fellowship for founders applications open",
  "new pre-seed venture fund launches to back early-stage founders",
  "new seed fund announced first close to back founders",
  "equity-free startup grant applications open",
  "non-dilutive funding program for startups apply now",
  "AI startup accelerator applications open",
  "grants for AI builders apply",
  "climate tech startup grant applications open",
  "health tech startup accelerator call for applications",
  "open source software grant program apply",
  "web3 ecosystem grant program for builders apply",
  "blockchain foundation launches developer grants",
  "student founder fellowship applications open",
  "women founders grant program applications",
  "India startup grant scheme applications open",
  "Europe startup accelerator call for applications",
  "Africa startup accelerator applications open",
  "Latin America startup accelerator applications open",
  "hardware and robotics startup accelerator applications",
  "deep tech founder fellowship with stipend",
  "venture firm opens pitch applications for founders",
  "government innovation agency opens funding call for startups",
  "SBIR STTR solicitation open topics small businesses",
  "EIC Horizon Europe call open for startups and SMEs",
  "foundation announces open call for startup applications",
  "big tech company launches startup accelerator program applications",
];

/** X API v2 query syntax. */
const X: string[] = [
  '("applications are open" OR "now accepting applications") (accelerator OR fellowship OR grant)',
  '("launching" OR "announcing") ("grant program" OR "grants program") builders',
  '("new fund" OR "fund I" OR "first close") (pre-seed OR seed) founders',
  '"apply now" (grant OR fellowship OR accelerator) founders',
];

const REDDIT: string[] = [
  "accelerator applications open",
  "startup grants apply",
  "non-dilutive funding founders",
  "fellowship for founders",
];

export const ALL_QUERIES: CrawlQuery[] = [
  ...WEB.map((q) => ({ q, source: "exa" as const })),
  ...X.map((q) => ({ q, source: "x" as const })),
  ...REDDIT.map((q) => ({ q, source: "reddit" as const })),
];

/** Rotates through the query set so each run covers a different slice. */
export function pickQueries(runIndex: number, perRun = 10): CrawlQuery[] {
  const out: CrawlQuery[] = [];
  for (let i = 0; i < perRun; i++) out.push(ALL_QUERIES[(runIndex * perRun + i) % ALL_QUERIES.length]);
  // Always include one social query of each kind per run.
  const x = X[runIndex % X.length];
  const r = REDDIT[runIndex % REDDIT.length];
  if (!out.some((o) => o.source === "x")) out.push({ q: x, source: "x" });
  if (!out.some((o) => o.source === "reddit")) out.push({ q: r, source: "reddit" });
  return out;
}
