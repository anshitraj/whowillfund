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
  "small business innovation grant competition open for applications",
  "Innovate UK funding competition open for startups",
  "Canada startup grant funding applications open",
  "Australia startup grant program applications open",
  "Southeast Asia startup grant or accelerator applications open",
  "Middle East startup accelerator or grant applications open",
  "social enterprise founder grant applications open",
  "agriculture and food startup grant applications open",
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

/** Rotates through the query set so two runs a day cover all of it. X and Reddit need their own API access. */
export function pickQueries(runIndex: number, perRun = 18): CrawlQuery[] {
  const usable = ALL_QUERIES.filter((q) => q.source === "exa"
    || (q.source === "x" ? process.env.X_BEARER_TOKEN : process.env.REDDIT_CLIENT_ID && process.env.REDDIT_CLIENT_SECRET));
  return Array.from({ length: Math.min(perRun, usable.length) }, (_, i) => usable[(runIndex * perRun + i) % usable.length]);
}
