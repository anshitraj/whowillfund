export const PROGRAM_TYPES = ["grant", "fellowship", "accelerator", "venture"] as const;
export type ProgramType = (typeof PROGRAM_TYPES)[number];

export const STAGES = ["idea", "pre-seed", "seed", "series-a", "growth"] as const;
export type Stage = (typeof STAGES)[number];

export const SECTORS = [
  "ai",
  "web3",
  "fintech",
  "climate",
  "health",
  "biotech",
  "devtools",
  "b2b-saas",
  "consumer",
  "deeptech",
  "hardware",
  "robotics",
  "open-source",
  "security",
  "edtech",
  "gaming",
  "marketplace",
  "social-impact",
  "defense",
] as const;
export type Sector = (typeof SECTORS)[number];

export const REGIONS = [
  "global",
  "us",
  "canada",
  "latam",
  "europe",
  "uk",
  "india",
  "asia",
  "mena",
  "africa",
  "oceania",
] as const;
export type Region = (typeof REGIONS)[number];

export type Audience =
  | "students"
  | "young"
  | "women"
  | "underrepresented"
  | "researchers"
  | "nonprofit"
  | "open-source"
  | "repeat-founders"
  | "solo";

export type Cadence = "rolling" | "batch" | "rounds" | "always";
export type ProgramStatus = "open" | "upcoming" | "closed";

export interface Contact {
  label: string;
  url: string;
}

/** Only availability is included in the public index. */
export type ContactOptions = {
  email: boolean; purpose?: string; x: boolean; call: boolean; linkedin?: boolean;
  /** How many named people a paid plan shows, and how many of them have an email. */
  people?: number; peopleEmails?: number;
  /** The firm publishes an address for pitches, or an investor invites them. */
  pitch?: boolean;
};

/** Someone who works on the program now, reached through professional channels only. */
export interface ContactPerson {
  name: string;
  title: string;
  focus?: string;
  linkedin?: string;
  x?: string;
  email?: string;
  /** Public page that prints this address. */
  emailSource?: string;
  /** Date the mailbox was confirmed, for an address found through a business contact service. */
  checkedAt?: string;
  source: string;
}

export interface PitchPartner {
  name: string;
  email: string;
  source: string;
  focus: string;
  profile?: string;
  invitation: string;
}

export interface PitchRoute {
  source: string;
  email?: string;
  note?: string;
  /** Show the published restrictions before the founder chooses this address. */
  confirm?: boolean;
}

export interface Program {
  slug: string;
  name: string;
  org: string;
  type: ProgramType;
  summary: string;
  /** Human-readable money line, e.g. "$500K" or "Up to €2.5M grant". */
  amount: string;
  /** Upper bound in USD for sorting. Approximate. */
  amountUsd?: number;
  equity: string;
  /** Empty array = sector-agnostic. */
  sectors: Sector[];
  stages: Stage[];
  regions: Region[];
  /** Country codes and area keys when known more precisely than `regions`. See lib/countries. */
  places?: string[];
  audience?: Audience[];
  cadence: Cadence;
  status: ProgramStatus;
  /** ISO date when applications close (or closed, for ended rounds), if known. */
  deadline?: string | null;
  /** ISO date when the next application window opens, if announced. */
  opensAt?: string | null;
  website: string;
  applyUrl: string;
  contacts: Contact[];
  contactOptions?: ContactOptions;
  pitch?: PitchRoute;
  pitchPartners?: PitchPartner[];
  requirements: string[];
  perks: string[];
  /** Plain-language eligibility caveat shown on the detail page. */
  eligibilityNote?: string;
  /** Why the program is listed: track record, backer, alumni. */
  notability?: string;
  source: "curated" | "exa" | "x" | "reddit" | "web";
  sourceUrl?: string;
  lastVerified: string;
  addedAt: string;
}

/** Slim shape sent to the browser for instant client-side filtering. */
export type ProgramCard = Pick<
  Program,
  | "slug"
  | "name"
  | "org"
  | "type"
  | "summary"
  | "amount"
  | "amountUsd"
  | "equity"
  | "sectors"
  | "stages"
  | "regions"
  | "places"
  | "audience"
  | "eligibilityNote"
  | "cadence"
  | "status"
  | "deadline"
  | "opensAt"
  | "website"
  | "applyUrl"
  | "addedAt"
  | "contactOptions"
> & { requirements?: string[]; hasPartnerPerks?: boolean };

export interface StartupProfile {
  domain: string | null;
  name: string;
  oneLiner: string;
  sectors: Sector[];
  stage: Stage;
  region: Region;
  /** Domain age in days from RDAP, when available. */
  ageDays: number | null;
  signals: string[];
  audience: Audience[];
  confidence: number;
  ranked?: string[];
  compareOnly?: boolean;
  method: "ai" | "heuristic" | "manual";
}

export const TYPE_LABEL: Record<ProgramType, string> = {
  grant: "Grant",
  fellowship: "Fellowship",
  accelerator: "Accelerator",
  venture: "Venture",
};

export const TYPE_PLURAL: Record<ProgramType, string> = {
  grant: "Grants",
  fellowship: "Fellowships",
  accelerator: "Accelerators",
  venture: "VC funds",
};

export const STAGE_LABEL: Record<Stage, string> = {
  idea: "Idea",
  "pre-seed": "Pre-seed",
  seed: "Seed",
  "series-a": "Series A",
  growth: "Growth",
};

export const SECTOR_LABEL: Record<Sector, string> = {
  ai: "AI",
  web3: "Web3",
  fintech: "Fintech",
  climate: "Climate",
  health: "Health",
  biotech: "Biotech",
  devtools: "Dev tools",
  "b2b-saas": "B2B SaaS",
  consumer: "Consumer",
  deeptech: "Deep tech",
  hardware: "Hardware",
  robotics: "Robotics",
  "open-source": "Open source",
  security: "Security",
  edtech: "Edtech",
  gaming: "Gaming",
  marketplace: "Marketplace",
  "social-impact": "Social impact",
  defense: "Defense",
};

export const REGION_LABEL: Record<Region, string> = {
  global: "Global",
  us: "United States",
  canada: "Canada",
  latam: "Latin America",
  europe: "Europe",
  uk: "United Kingdom",
  india: "India",
  asia: "Asia",
  mena: "Middle East",
  africa: "Africa",
  oceania: "Oceania",
};

export const AUDIENCE_LABEL: Record<Audience, string> = {
  students: "Students",
  young: "Under 23",
  women: "Women founders",
  underrepresented: "Underrepresented founders",
  researchers: "Researchers",
  nonprofit: "Nonprofits",
  "open-source": "Open-source maintainers",
  "repeat-founders": "Repeat founders",
  solo: "Solo founders welcome",
};
