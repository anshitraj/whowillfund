import { SECTOR_LABEL, SECTORS, TYPE_PLURAL, type Program, type ProgramType, type Sector } from "./types";

type Listed = Pick<Program, "type" | "sectors" | "stages" | "equity" | "audience">;
export type Topic = { slug: string; title: string; group: "Type" | "Sector" | "Sector grants" | "Founder"; match: (p: Listed) => boolean };

/** A topic needs this many programs of its own to get a page. */
export const MIN_PROGRAMS = 8;

export const TYPE_TOPIC: Record<ProgramType, string> = {
  grant: "startup-grants",
  fellowship: "startup-fellowships",
  accelerator: "startup-accelerators",
  venture: "vc-funds",
};

const sectorName = (s: Sector) => (s === "ai" || s === "b2b-saas" ? SECTOR_LABEL[s] : SECTOR_LABEL[s].replace(/^Dev tools$/, "Developer tools"));
const sectorSlug = (s: Sector) => (s === "devtools" ? "developer-tools" : s === "deeptech" ? "deep-tech" : s);

/** Search pages people actually look for. Sector topics only count programs that name the sector. */
export const TOPICS: Topic[] = [
  ...(Object.keys(TYPE_TOPIC) as ProgramType[]).map((type): Topic => ({
    slug: TYPE_TOPIC[type],
    title: type === "venture" ? "VC funds for startups" : `Startup ${TYPE_PLURAL[type].toLowerCase()}`,
    group: "Type",
    match: (p) => p.type === type,
  })),
  { slug: "non-dilutive-funding", title: "Non-dilutive startup funding", group: "Founder", match: (p) => p.equity === "None" },
  { slug: "idea-stage-funding", title: "Idea-stage startup funding", group: "Founder", match: (p) => p.stages.includes("idea") },
  { slug: "student-founders", title: "Funding for student founders", group: "Founder", match: (p) => !!p.audience?.includes("students") },
  { slug: "researchers", title: "Startup funding for researchers", group: "Founder", match: (p) => !!p.audience?.includes("researchers") },
  ...SECTORS.map((s): Topic => ({
    slug: sectorSlug(s),
    title: `${sectorName(s)} startup funding`,
    group: "Sector",
    match: (p) => p.sectors.includes(s),
  })),
  ...SECTORS.map((s): Topic => ({
    slug: `${sectorSlug(s)}-grants`,
    title: `${sectorName(s)} grants`,
    group: "Sector grants",
    match: (p) => p.type === "grant" && p.sectors.includes(s),
  })),
];

export const topicBySlug = (slug: string) => TOPICS.find((t) => t.slug === slug);
export const liveTopics = (programs: Listed[]) => TOPICS.filter((t) => programs.filter(t.match).length >= MIN_PROGRAMS);
