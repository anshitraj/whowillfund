import { placeName, placesOf } from "./countries";
import { deadlineLines } from "./deadline";
import { SITE } from "./site";
import { TYPE_LABEL, type Program, type ProgramType } from "./types";

export const absoluteUrl = (path = "/") => new URL(path, SITE.url).href;

type Facts = Pick<Program, "name" | "org" | "type" | "amount" | "equity" | "regions" | "places" | "cadence" | "status" | "deadline" | "opensAt">;

const WHAT: Record<ProgramType, string> = {
  grant: "a grant",
  fellowship: "a fellowship",
  accelerator: "an accelerator",
  venture: "a VC fund",
};

/** One plain-text line with the facts people ask about. Dates are absolute, so cached copies stay true. */
export function programFacts(p: Facts) {
  const places = placesOf(p).map(placeName);
  const { main, sub } = deadlineLines(p, null);
  return [
    `${p.name} is ${WHAT[p.type]}${p.org && p.org !== p.name ? ` from ${p.org}` : ""}.`,
    `Funding: ${p.amount}.`,
    p.equity === "None" ? "Takes no equity." : `Equity: ${p.equity}.`,
    `Open to: ${places.includes("Global") ? "founders worldwide" : places.join(", ")}.`,
    `Deadline: ${main}${sub ? ` (${sub.toLowerCase()})` : ""}.`,
  ].join(" ").replace(/\.\./g, ".");
}

export function breadcrumbs(items: [name: string, path: string][]) {
  return {
    "@type": "BreadcrumbList",
    itemListElement: items.map(([name, path], i) => ({
      "@type": "ListItem", position: i + 1, name, item: absoluteUrl(path),
    })),
  };
}

export function itemList(programs: { name: string; slug: string }[], name: string) {
  return {
    "@type": "ItemList",
    name,
    numberOfItems: programs.length,
    itemListElement: programs.slice(0, 50).map((p, i) => ({
      "@type": "ListItem", position: i + 1, name: p.name, url: absoluteUrl(`/p/${p.slug}`),
    })),
  };
}

export function programJsonLd(p: Program, trail: [string, string][]) {
  const org = { "@type": "Organization", name: p.org || p.name, url: p.website };
  const shared = { name: p.name, description: p.summary, url: p.website };
  const about =
    p.type === "grant" || p.type === "fellowship"
      ? { "@type": "MonetaryGrant", ...shared, funder: org }
      : { "@type": "Service", ...shared, serviceType: p.type === "venture" ? "Venture capital" : "Startup accelerator", provider: org };
  return [
    {
      "@type": "WebPage",
      "@id": absoluteUrl(`/p/${p.slug}`),
      url: absoluteUrl(`/p/${p.slug}`),
      name: `${p.name} — ${TYPE_LABEL[p.type]}`,
      description: programFacts(p),
      dateModified: p.lastVerified,
      isPartOf: { "@id": absoluteUrl("/#website") },
      about,
    },
    breadcrumbs(trail),
  ];
}
