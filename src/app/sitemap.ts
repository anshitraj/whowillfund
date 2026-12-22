import type { MetadataRoute } from "next";
import { countrySlug } from "@/lib/countries";
import { liveTopics } from "@/lib/topics";
import { getAllPrograms, getCountryStats } from "@/lib/programs";
import { SITE } from "@/lib/site";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [programs, { countries }] = await Promise.all([getAllPrograms(), getCountryStats()]);
  const base = SITE.url.replace(/\/$/, "");
  return [
    { url: `${base}/`, changeFrequency: "daily", priority: 1 },
    { url: `${base}/programs`, changeFrequency: "daily", priority: 0.9 },
    { url: `${base}/idea`, changeFrequency: "monthly", priority: 0.5 },
    { url: `${base}/pricing`, changeFrequency: "monthly", priority: 0.5 },
    { url: `${base}/privacy`, changeFrequency: "yearly", priority: 0.2 },
    { url: `${base}/terms`, changeFrequency: "yearly", priority: 0.2 },
    { url: `${base}/refund`, changeFrequency: "yearly", priority: 0.2 },
    { url: `${base}/contact`, changeFrequency: "monthly", priority: 0.3 },
    { url: `${base}/countries`, changeFrequency: "weekly", priority: 0.8 },
    { url: `${base}/deadlines`, changeFrequency: "daily", priority: 0.9 },
    { url: `${base}/funding`, changeFrequency: "weekly", priority: 0.8 },
    { url: `${base}/programs/all`, changeFrequency: "daily", priority: 0.6 },
    ...liveTopics(programs).map((t) => ({
      url: `${base}/funding/${t.slug}`,
      changeFrequency: "daily" as const,
      priority: 0.8,
    })),
    // Countries with no program of their own only repeat their region, so they stay out of search.
    ...countries.filter((c) => c.own > 0).map((c) => ({
      url: `${base}/countries/${countrySlug(c.code)}`,
      changeFrequency: "weekly" as const,
      priority: 0.6,
    })),
    ...programs.map((p) => ({
      url: `${base}/p/${p.slug}`,
      lastModified: p.lastVerified,
      changeFrequency: "weekly" as const,
      priority: 0.7,
    })),
  ];
}
