import type { Audience, Region, Sector, Stage } from "@/lib/types";
import type { SiteSignals } from "./extract";

const SECTOR_KEYWORDS: Record<Sector, string[]> = {
  ai: [" ai ", "ai-", "artificial intelligence", "llm", "machine learning", "gpt", "ai agent", "agents", "generative", "copilot", "neural", "inference", "foundation model"],
  web3: ["blockchain", "crypto", "web3", " defi ", "nft", "crypto wallet", "onchain", "on-chain", "ethereum", "solana", "smart contract", " dao", "stablecoin", "layer 2", "rollup"],
  fintech: ["payments", "fintech", "banking", "lending", "invoice", "accountant", "bookkeeping", "bank statement", "payroll", "treasury", "remittance", "accounting", "insurance", "credit card", "neobank", "expense"],
  climate: ["climate", "carbon", "emissions", "solar", "battery", "batteries", "decarbon", "renewable", "grid", "net zero", "sustainab", "electrification"],
  health: ["health", "patient", "clinic", "medical", "doctor", "healthcare", "therapy", "telehealth", "mental health", "hospital", "care team"],
  biotech: ["biotech", "drug discovery", "therapeutic", "genomic", "protein", "molecule", "clinical trial", "synthetic biology", "biology"],
  devtools: ["developer", " api", " sdk", "devops", "github", " cli", "infrastructure", "database", "observability", "deploy", "open-source", "codebase", "engineers"],
  "b2b-saas": ["saas", "for teams", "workflow", "enterprise", " crm", "b2b", "dashboard", "productivity", "automation", "integrations", "book a demo", "request a demo"],
  consumer: ["app store", "google play", "download the app", "creators", "friends", "dating", "fitness", "consumers", "lifestyle"],
  deeptech: ["quantum", "fusion", "photonics", "advanced materials", "satellite", "space", "nuclear", "semiconductor"],
  hardware: ["hardware", "device", "sensor", "manufactur", "chip", "3d print", "firmware", "iot"],
  robotics: ["robot", "robotics", "autonomous", "drone", "humanoid"],
  "open-source": ["open source", "open-source", "mit license", "apache 2.0", "star us on github"],
  security: ["security", "cyber", "threat", "vulnerab", "compliance", "soc 2", "zero trust", "identity", "fraud"],
  edtech: ["education", "learning", "students", "course", "tutor", "teachers", "school", "curriculum"],
  gaming: ["game", "gaming", "esports", "players", "multiplayer"],
  marketplace: ["marketplace", "buyers and sellers", "vendors", "listings", "two-sided", "book now"],
  "social-impact": ["nonprofit", "non-profit", "social impact", "underserved", "ngo", "charity", "low-income", "refugee"],
  defense: ["defense", "defence", "national security", "military", "dual-use"],
};

export function detectSectors(s: SiteSignals): Sector[] {
  const blob = ` ${[s.title, s.description, ...s.headings, s.text.slice(0, 5000)].join(" ").toLowerCase()} `;
  const head = ` ${[s.title, s.description, ...s.headings.slice(0, 6)].join(" ").toLowerCase()} `;
  const scores = (Object.keys(SECTOR_KEYWORDS) as Sector[]).map((sector) => {
    let score = 0;
    for (const kw of SECTOR_KEYWORDS[sector]) {
      const whole = /^(?:space|ngo|iot|cli|api|sdk|dao|nft|llm|ai|defi)$/.test(kw.trim());
      const pattern = whole ? new RegExp(`\\b${kw.trim()}\\b`, "g") : kw;
      const n = blob.split(pattern).length - 1;
      score += Math.min(n, 6);
      if (typeof pattern === "string" ? head.includes(pattern) : pattern.test(head)) score += 4;
    }
    return { sector, score };
  });
  scores.sort((a, b) => b.score - a.score);
  const top = scores.filter((x) => x.score >= 4).slice(0, 3).map((x) => x.sector);
  if (!top.length && scores[0].score > 0) top.push(scores[0].sector);
  if (s.githubUrl && !top.includes("open-source") && /open.?source/i.test(blob)) top.push("open-source");
  return top;
}

const TLD_REGION: [RegExp, Region][] = [
  [/\.in$/, "india"],
  [/\.(uk)$/, "uk"],
  [/\.(de|fr|es|it|nl|eu|se|fi|dk|no|pl|pt|ie|at|be|ch|cz|ee|lt|lv|gr|ro|hu)$/, "europe"],
  [/\.ca$/, "canada"],
  [/\.(br|mx|ar|cl|pe|uy)$/, "latam"],
  [/\.(ng|ke|za|gh|eg|rw|ug|tz|ma)$/, "africa"],
  [/\.(sg|jp|kr|id|my|ph|vn|th|hk|tw|cn|pk|bd|lk)$/, "asia"],
  [/\.(ae|sa|il|qa|bh|kw|om|jo)$/, "mena"],
  [/\.(au|nz)$/, "oceania"],
];

const TEXT_REGION: [RegExp, Region][] = [
  [/₹|\bindia(?:n)?\b|\binr\b|bengaluru|bangalore|mumbai|new delhi|gurugram|gurgaon|hyderabad|\bpune\b|chennai|noida/i, "india"],
  [/\blondon\b|manchester|£|\bltd\b.*england|registered in england/i, "uk"],
  [/\bberlin\b|\bparis\b|amsterdam|stockholm|madrid|barcelona|munich|lisbon|copenhagen|helsinki|\bgmbh\b|€/i, "europe"],
  [/lagos|nairobi|cape town|johannesburg|accra|kigali/i, "africa"],
  [/são paulo|sao paulo|mexico city|buenos aires|bogotá|bogota|santiago/i, "latam"],
  [/singapore|jakarta|tokyo|seoul|manila|kuala lumpur|ho chi minh/i, "asia"],
  [/dubai|abu dhabi|riyadh|tel aviv/i, "mena"],
  [/\bcanada\b|toronto|vancouver|montreal|waterloo/i, "canada"],
  [/sydney|melbourne|auckland/i, "oceania"],
  [/\bunited states\b|\busa\b|san francisco|new york|\bnyc\b|delaware|palo alto|seattle|austin|boston|los angeles|\binc\.\b/i, "us"],
];

export function detectRegion(domain: string | null, s: SiteSignals | null): Region {
  if (domain) for (const [re, r] of TLD_REGION) if (re.test(domain)) return r;
  if (s) {
    const blob = `${s.text.slice(-3000)} ${s.text.slice(0, 2000)}`;
    for (const [re, r] of TEXT_REGION) if (re.test(blob)) return r;
  }
  return "global";
}

const ORDER: Stage[] = ["idea", "pre-seed", "seed", "series-a", "growth"];

/** Upper bound on stage implied by how recently the domain was registered. */
export function stageCapForAge(ageDays: number | null): Stage {
  if (ageDays === null) return "growth";
  if (ageDays < 90) return "pre-seed";
  if (ageDays < 365) return "seed";
  if (ageDays < 730) return "series-a";
  return "growth";
}

export function capStage(stage: Stage, cap: Stage): Stage {
  return ORDER.indexOf(stage) > ORDER.indexOf(cap) ? cap : stage;
}

export function detectStage(s: SiteSignals | null, ageDays: number | null): { stage: Stage; signals: string[] } {
  const signals: string[] = [];
  if (ageDays !== null) {
    signals.push(
      ageDays < 60
        ? `Domain registered ${ageDays} days ago`
        : ageDays < 730
          ? `Domain about ${Math.round(ageDays / 30)} months old`
          : `Domain about ${Math.round(ageDays / 365)} years old`,
    );
  }
  if (!s || s.text.length < 200) {
    signals.push("Little or no public website content");
    return { stage: capStage("idea", stageCapForAge(ageDays)), signals };
  }

  const lower = s.text.toLowerCase();
  let stage: Stage = "pre-seed";
  if (s.hasWaitlist && !s.hasPricing) {
    stage = "idea";
    signals.push("Waitlist / early-access page");
  }
  if (s.hasPricing) {
    stage = "pre-seed";
    signals.push("Public pricing — product is live");
  }
  if (s.hasPricing && s.hasCustomers) {
    stage = "seed";
    signals.push("Customer logos or testimonials");
  }
  if (s.backedBy.length) {
    signals.push(`Mentions ${s.backedBy.slice(0, 3).join(", ")}`);
    if (ORDER.indexOf(stage) < 2) stage = "seed";
  }
  if (s.hasCareers) {
    signals.push("Hiring");
    if (s.hasCustomers && ORDER.indexOf(stage) < 2) stage = "seed";
  }
  if (/\bseries a\b/.test(lower)) {
    stage = "series-a";
    signals.push("Mentions a Series A");
  }
  if (/\bseries [b-e]\b|\bunicorn\b|publicly traded|nasdaq|nyse/.test(lower)) {
    stage = "growth";
    signals.push("Mentions a late-stage round");
  }
  return { stage: capStage(stage, stageCapForAge(ageDays)), signals };
}

export function detectAudience(s: SiteSignals | null, sectors: Sector[]): Audience[] {
  const out: Audience[] = [];
  if (!s) return out;
  const lower = s.text.toLowerCase();
  if (sectors.includes("open-source") || (s.githubUrl && /open.?source/.test(lower))) out.push("open-source");
  if (/\b(?:we are|we're|is|our) (?:an? )?(?:registered )?(?:non-?profit|501\(c\)|charity)|^(?:a )?non-?profit\b/.test(lower))
    out.push("nonprofit");
  return out;
}
