import { FREE_MONTHLY } from "@/lib/credit-packs";
import { countrySlug } from "@/lib/countries";
import { getCountryStats, getIndexStats, getProgramCards } from "@/lib/programs";
import { absoluteUrl } from "@/lib/seo";
import { SITE } from "@/lib/site";
import { liveTopics } from "@/lib/topics";

/** Guide for AI agents: what the site is, how to use it and where the data lives. */
export async function GET() {
  const [stats, { countries }, cards] = await Promise.all([getIndexStats(), getCountryStats(), getProgramCards()]);
  const link = (name: string, path: string, note = "") => `- [${name}](${absoluteUrl(path)})${note && `: ${note}`}`;
  const text = [
    `# ${SITE.name}`,
    `> Free index of ${stats.total} startup funding programs: ${stats.grants} grants, ${stats.fellowships} fellowships, ${stats.accelerators} accelerators and ${stats.venture} VC funds. Each listing shows the amount, equity, who can apply, the deadline and the official application page. No account is needed to search.`,
    `Listings are drawn from public sources and rechecked on rotation. Most recent check: ${stats.lastVerified}. Terms change, so confirm amounts and deadlines on the official page before advising someone to apply. ${SITE.name} is not affiliated with the programs, does not submit applications and takes no share of funding.`,
    "## Data",
    [
      link("Every program as text", "/llms-full.txt", "one line each with funding, equity, eligibility, deadline and link"),
      link("Every program, A to Z", "/programs/all"),
      link("Upcoming deadlines", "/deadlines", "soonest first"),
      link("Program search", "/programs", "accepts q, type, sector, stage, country (ISO code), nd=1 for no equity and sort=deadline as query parameters"),
    ].join("\n"),
    "## Topics",
    liveTopics(cards).map((t) => link(t.title, `/funding/${t.slug}`)).join("\n"),
    "## Countries",
    countries.filter((c) => c.own > 0).map((c) => link(c.name, `/countries/${countrySlug(c.code)}`)).join("\n"),
    "## About",
    [
      link("Match a startup", "/", "enter a website domain to get eligible programs"),
      link("Describe an idea", "/idea", "for founders without a website"),
      link("Pricing", "/pricing", `free search and ${FREE_MONTHLY} free applications a month`),
      link("Contact", "/contact"),
    ].join("\n"),
  ].join("\n\n");
  return new Response(text + "\n", { headers: { "content-type": "text/plain; charset=utf-8" } });
}
