import { registrableDomain } from "@/lib/analyze/domain";
import { getDomainRegisteredAt } from "@/lib/analyze/rdap";
import { getExa } from "./exa";

/**
 * Quality gate for auto-discovered programs. Who Will Fund only lists programs
 * founders have heard of (or should have): official bodies, established
 * institutions, and funds/accelerators with an independent public footprint.
 * Anything that fails is stored unpublished for manual review, never shown.
 */

export const NOTABILITY_KINDS = [
  "government",
  "institution",
  "big-tech",
  "major-ecosystem",
  "established-vc",
  "established-program",
  "unknown",
] as const;
export type NotabilityKind = (typeof NOTABILITY_KINDS)[number];

export interface NotabilityResult {
  ok: boolean;
  tier: "official" | "trusted-host" | "corroborated" | "rejected";
  reason: string;
}

/** Government, EU, military and academic hosts: official by definition. */
const OFFICIAL_HOST =
  /(^|\.)(gov|mil|edu|gc\.ca|canada\.ca|europa\.eu|gouv\.fr|bund\.de|admin\.ch|govt\.nz|ukri\.org|nic\.in|gov\.[a-z]{2}|go\.[a-z]{2}|ac\.[a-z]{2}|edu\.[a-z]{2})$/;

export const isOfficialHost = (host: string) => OFFICIAL_HOST.test(host);

/** Hosts that don't count as independent coverage. */
const NOT_INDEPENDENT =
  /(^|\.)(x\.com|twitter\.com|reddit\.com|linkedin\.com|facebook\.com|instagram\.com|youtube\.com|medium\.com|substack\.com|beehiiv\.com|t\.co|lu\.ma|luma\.com|eventbrite\.com|meetup\.com|github\.com|f6s\.com|gust\.com|notion\.site|bsky\.app|vercel\.app|netlify\.app|t\.me|tg\.me|typeform\.com|google\.com|forms\.gle|tally\.so|threads\.(com|net)|ashbyhq\.com|lever\.co|greenhouse\.io|workable\.com)$/;

/** Listing / aggregator sites that repost anything — not evidence anyone has heard of a program. */
const AGGREGATOR = /(jobs|career|remotew|remoteok|remotenex|himalayas|jobrona|remoshift|vc4a|findmymoney|getfund|fundraisingfox|investordatabase|opportunit|universe|atlas|fellowships\.com|scholarship|grant|fundsforngos|startupdeal|founder-?nav|builduplabs|incubatorpro|xraze|startuplinkx|directory|listing|nitter|xitter|causo|questbook|proposals\.app|ethstars|earnkit|perks|openfundingdata|yespress|thebatchroom|heydormy|dapp\.ing|advance\.to|hacklist|risein|startupperk|saasoffer|openvc|vcinfo|akta\.pro|globalvcconnect|mentornity|stayclued|hashtagweb3|techbloat|itechguides|aipromonow)/i;

const MIN_DOMAIN_AGE_DAYS = 365;
const MIN_INDEPENDENT_SOURCES = 6;

/** First cohorts and debut funds have no track record yet. */
const BRAND_NEW = /\b(inaugural|first[- ](cohort|batch|edition|call|fund)|debut fund|fund i\b|pilot (program|cohort)|newly launched|launching (a|its|our) (new )?(program|fund|accelerator|fellowship))\b/i;

const hostOf = (u: string) => {
  try {
    return new URL(u).hostname.replace(/^www\./, "").toLowerCase();
  } catch {
    return "";
  }
};

/** Registrable domains of everything already in the index — new programs from these orgs pass. */
export function trustedDomains(urls: string[]): Set<string> {
  const out = new Set<string>();
  for (const u of urls) {
    const h = hostOf(u);
    if (h) out.add(registrableDomain(h));
  }
  return out;
}

export async function checkNotability(
  p: { name: string; org: string; website: string; notability: NotabilityKind; summary?: string },
  trusted: Set<string>,
): Promise<NotabilityResult> {
  const host = hostOf(p.website);
  if (!host) return { ok: false, tier: "rejected", reason: "no valid website" };
  const domain = registrableDomain(host);

  if (BRAND_NEW.test(`${p.name} ${p.summary ?? ""}`)) {
    return { ok: false, tier: "rejected", reason: "brand-new program or fund — no track record yet" };
  }
  if (OFFICIAL_HOST.test(host)) return { ok: true, tier: "official", reason: `official host ${host}` };
  if (trusted.has(domain)) return { ok: true, tier: "trusted-host", reason: `org already in index (${domain})` };

  if (p.notability === "unknown") return { ok: false, tier: "rejected", reason: "model could not establish notability" };

  // Brand-new domains are almost always programs no one has heard of.
  const registered = await getDomainRegisteredAt(domain);
  if (registered) {
    const ageDays = Math.floor((Date.now() - Date.parse(registered)) / 86_400_000);
    if (ageDays < MIN_DOMAIN_AGE_DAYS) {
      return { ok: false, tier: "rejected", reason: `domain ${domain} registered ${ageDays} days ago` };
    }
  }

  // Independent coverage: distinct outside sites that actually name the org.
  const client = getExa();
  if (!client) return { ok: false, tier: "rejected", reason: "EXA_API_KEY missing — cannot corroborate" };
  const needle = (p.org || p.name).toLowerCase();
  const orgTokens = needle.split(/[^a-z0-9]+/).filter((t) => t.length > 3 && !["foundation", "network", "capital", "ventures", "labs", "fund", "group"].includes(t));
  try {
    const res = await client.search(`${p.name} ${p.org !== p.name ? p.org : ""}`.trim(), {
      numResults: 25,
      contents: { text: { maxCharacters: 1500 } },
    });
    const sources = new Set<string>();
    for (const r of res.results) {
      const h = hostOf(r.url);
      if (!h || NOT_INDEPENDENT.test(h) || AGGREGATOR.test(h)) continue;
      const d = registrableDomain(h);
      if (d === domain) continue;
      const label = d.split(".")[0];
      if (label.length > 3 && orgTokens.some((t) => label.includes(t))) continue; // org's own other sites
      const blob = `${r.title ?? ""} ${(r as { text?: string }).text ?? ""}`.toLowerCase();
      if (blob.includes(needle)) sources.add(d);
    }
    if (sources.size >= MIN_INDEPENDENT_SOURCES) {
      // Corroborated only by coverage, not by an official host: publish only with strong coverage.
      return { ok: true, tier: "corroborated", reason: `${sources.size} independent sources (${[...sources].slice(0, 4).join(", ")})` };
    }
    return { ok: false, tier: "rejected", reason: `only ${sources.size} independent sources mention "${p.org || p.name}"` };
  } catch (err) {
    return { ok: false, tier: "rejected", reason: `corroboration failed: ${(err as Error).message}` };
  }
}
