import { DEFAULT_PERKS } from "@/data/programs";
import { placeName, placesOf } from "./countries";
import { SECTOR_LABEL, STAGE_LABEL, type Program } from "./types";

const partners = [
  ["Cloudflare", "cloudflare.svg", /\bCloudflare\b/i],
  ["Alchemy", "alchemy.svg", /\bAlchemy\b/i],
  ["Google Cloud", "google-cloud.svg", /\b(?:google cloud|gcp)\b/i],
  ["AWS", "aws.svg", /\bAWS\b/i],
  ["DigitalOcean", "digital-ocean-icon.svg", /\bDigitalOcean\b/i],
  ["Microsoft Azure", "azure-icon.svg", /\bAzure\b/i],
  ["Microsoft", "microsoft-icon.svg", /\bMicrosoft\b(?! Azure)/i],
  ["OpenAI", "openai-icon.svg", /\bOpenAI\b/i],
  ["Anthropic", "anthropic-icon.svg", /\bAnthropic\b/i],
  ["Stripe", "stripe.svg", /\bStripe\b/i],
  ["NVIDIA", "nvidia.svg", /\bNVIDIA\b/i],
  ["Deel", "deel.png", /\bDeel\b/i],
  ["Vercel", "vercel-icon.svg", /\bVercel\b/i],
  ["v0", "v0.svg", /\bv0\b/i],
] as const;

type PartnerName = (typeof partners)[number][0];
type Offers = { url: string; providers: PartnerName[]; terms?: string };
const offers: Record<string, Offers> = {
  "y-combinator": {
    url: "https://www.ycombinator.com/apply",
    providers: ["Google Cloud", "AWS", "Microsoft Azure", "OpenAI", "Anthropic", "Stripe"],
  },
  techstars: {
    url: "https://www.techstars.com/capital",
    providers: ["Google Cloud", "AWS", "DigitalOcean"],
    terms: "$100,000 in credits · 24 months",
  },
  "a16z-speedrun": {
    url: "https://speedrun.a16z.com/perks",
    providers: ["Google Cloud", "AWS", "Microsoft", "OpenAI", "Anthropic", "NVIDIA", "Stripe", "Deel"],
  },
};

export function hasPartnerPerks(p: Program) {
  return (
    Boolean(offers[p.slug]) ||
    [p.amount, p.summary, ...p.perks].some((text) => /\b(?:credits|discounts?|partner (?:deals|perks))\b/i.test(text))
  );
}

export function partnerOffers(p: Program) {
  const listed = offers[p.slug];
  const creditText = [...p.perks, p.amount, p.summary]
    .filter((line) => /\b(?:credits?|discounts?|perks?|deals?)\b/i.test(line))
    .join(" ");
  return {
    url: listed?.url || p.sourceUrl || p.website,
    terms: listed?.terms,
    providers: partners
      .filter(([name, , pattern]) => (listed ? listed.providers.includes(name) : pattern.test(creditText)))
      .map(([name, file]) => ({ name, file })),
  };
}

const caveats: Record<string, string[]> = {
  "y-combinator": [
    "The first $125K costs 7% equity. The remaining $375K converts into additional shares later, so your total dilution can exceed 7%.",
    "Plan for three months in San Francisco, including travel and housing costs.",
  ],
  techstars: [
    "Techstars takes 5% for $20K. The rest of the investment converts into additional equity later.",
    "Asia Pacific programs offer $120K in total. Check the investment and attendance requirements for your location.",
  ],
  "a16z-speedrun": [
    "The $1M figure is a maximum. Confirm your offer and how the SAFE will convert into shares.",
    "The accelerator lasts 12 weeks. Check which sessions require the founders to attend in person.",
  ],
  "thiel-fellowship": [
    "Applicants must be 22 or younger and have no university degree.",
    "If you’re enrolled in college, you’ll need to take time away to accept the fellowship.",
  ],
  "z-fellows": [
    "If you take the $10K, it converts to equity at your next priced round, with a $1B valuation cap.",
    "The program lasts just one week. Plan what you want to build and which questions to bring to mentors.",
  ],
};

const checks = {
  grant: "Which expenses qualify, and will you need to pay any costs up front before reimbursement?",
  accelerator: "Check the weekly time commitment and whether you’ll need to travel or relocate.",
  fellowship: "Can you keep your job or stay enrolled while meeting the fellowship’s time commitment?",
  venture: "Ask what ownership stake and decision rights the fund expects in your round.",
};

export function considerations(p: Program) {
  const items: string[] = [];
  if (p.status === "closed")
    items.push("Applications are closed. Check the next opening before preparing a submission.");
  if (p.status === "upcoming")
    items.push(
      p.opensAt
        ? `Applications open on ${p.opensAt.slice(0, 10)}.`
        : "Applications haven’t opened yet. Check the next start date.",
    );
  if (caveats[p.slug]) return [...items, ...caveats[p.slug]];
  if (p.equity !== "None" && p.equity !== "Equity") items.push(p.equity);
  else if (p.equity === "Equity" && p.type !== "venture")
    items.push("Ask whether the offer requires equity and how much ownership you would give up.");
  if (!p.regions.includes("global") && p.regions.length) {
    items.push(
      `Check whether your team or company must be based in a covered location (${placesOf(p).map(placeName).join(", ")}).`,
    );
  }
  if (items.length < 2 && /varies|case by case|undisclosed/i.test(p.amount)) {
    items.push("The amount isn’t fixed. Confirm the available budget before including it in your plans.");
  }
  if (items.length < 2) items.push(checks[p.type]);
  return items;
}

export function benefits(p: Program) {
  const defaults = DEFAULT_PERKS[p.type];
  const generic = p.perks.length === defaults.length && p.perks.every((item) => defaults.includes(item));
  const items = generic ? [] : p.perks.filter((item) => item.trim());
  if (generic) {
    if (/\bmentors?(?:hip|ing)?\b/i.test(p.summary)) items.push("Mentorship");
    if (/\binvestor (?:access|networks?|introductions?)\b/i.test(p.summary)) items.push("Access to investors");
    if (/\btechnical training\b/i.test(p.summary)) items.push("Technical training");
    if (/\bhardware discounts\b/i.test(p.summary)) items.push("Hardware discounts");
    const credit = p.summary.match(/\b(?:compute |API |cloud |Anthropic )?credits\b/i);
    if (credit && !/credits/i.test(p.amount)) items.push(credit[0][0].toUpperCase() + credit[0].slice(1));
  }
  if (p.amount && !/^varies$/i.test(p.amount.trim()) && !items.some((item) => item.includes(p.amount))) {
    const amount =
      p.slug === "z-fellows" || p.slug === "z-fellows-programme" ? `Optional ${p.amount} investment` : p.amount;
    items.unshift(amount);
  }
  if (p.equity === "None" && !items.some((item) => /equity|dilut/i.test(item))) items.push("You keep your equity");
  if (items.length < 2 && p.sectors.length) {
    items.push(`Focus areas include ${p.sectors.map((s) => SECTOR_LABEL[s]).join(", ")}`);
  }
  if (
    items.length < 2 &&
    p.regions.includes("global") &&
    /open (?:to (?:applicants|founders) )?worldwide/i.test(p.eligibilityNote || p.summary)
  )
    items.push("Open to applicants worldwide");
  if (items.length < 2 && p.stages.length && !/→|seed|growth/i.test(p.amount))
    items.push(`Supports startups at these stages — ${p.stages.map((s) => STAGE_LABEL[s]).join(", ")}`);
  if (items.length < 2 && p.regions.length && !p.regions.includes("global"))
    items.push(`Backs teams in ${placesOf(p).map(placeName).join(", ")}`);
  return items.length ? [...new Set(items)] : [p.summary];
}
