import Link from "next/link";
import { BrandIntro } from "@/components/brand-loader";
import { DomainSearch } from "@/components/domain-search";
import { Faq, FAQS } from "@/components/faq";
import { ProgramCard } from "@/components/program-card";
import { FundingHeadline } from "@/components/funding-headline";
import { HowItWorks } from "@/components/how-it-works";
import { DEMO_PROGRAMS } from "@/components/how-it-works/demo-programs";
import { JsonLd } from "@/components/json-ld";
import { absoluteUrl } from "@/lib/seo";
import { SITE } from "@/lib/site";
import { TYPE_TOPIC } from "@/lib/topics";
import { getIndexStats, getProgramCards } from "@/lib/programs";

const FEATURED = [
  "y-combinator",
  "thiel-fellowship",
  "eic-accelerator",
  "a16z-speedrun",
  "ethereum-foundation-esp",
  "hustle-fund",
];

const SPOTLIGHT = ["y-combinator", "techstars", "thiel-fellowship", "a16z-speedrun", "z-fellows"];

export default async function Home() {
  const [stats, cards] = await Promise.all([getIndexStats(), getProgramCards()]);
  const featured = FEATURED.map((slug) => cards.find((c) => c.slug === slug && c.status === "open")).filter(
    (c) => c !== undefined,
  );
  const highlights = SPOTLIGHT.flatMap((slug) => {
    const card = cards.find((c) => c.slug === slug && c.status === "open");
    if (!card) return [];
    const { name, amount, website } = card;
    return [{ slug, name, amount, website }];
  });

  const demoPrograms = DEMO_PROGRAMS.flatMap((slug) => {
    const card = cards.find((c) => c.slug === slug);
    if (!card) return [];
    const { name, amount, website, deadline, opensAt, cadence, status } = card;
    return [{ slug, name, amount, website, deadline, opensAt, cadence, status }];
  });

  return (
    <>
      <BrandIntro />
      <JsonLd
        graph={[
          {
            "@type": "Organization",
            "@id": absoluteUrl("/#organization"),
            name: SITE.name,
            url: absoluteUrl("/"),
            logo: absoluteUrl("/icon.svg"),
            description: SITE.description,
          },
          {
            "@type": "WebSite",
            "@id": absoluteUrl("/#website"),
            name: SITE.name,
            alternateName: "whowillfund.me",
            url: absoluteUrl("/"),
            publisher: { "@id": absoluteUrl("/#organization") },
          },
          {
            "@type": "FAQPage",
            mainEntity: FAQS.map((f) => ({
              "@type": "Question",
              name: f.q,
              acceptedAnswer: { "@type": "Answer", text: f.a },
            })),
          },
        ]}
      />
      <section className="mx-auto max-w-6xl px-5 pt-11 pb-10 text-center sm:pt-22 sm:pb-23 lg:pt-26">
        <FundingHeadline programs={highlights} />
        <p className="mx-auto mt-5 max-w-[660px] text-base leading-[1.45] tracking-[-.02em] text-balance text-muted sm:mt-9 sm:text-[21px]">
          Find grants, fellowships, accelerators and VC funds that fit your startup. Search {stats.total} programs for
          free, no sign-up needed.
        </p>
        <div className="mx-auto mt-6 max-w-[564px] sm:mt-10">
          <DomainSearch programCount={stats.total} />
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 pb-20 max-sm:pb-10">
        <h2 className="section-title mb-6 max-sm:mb-4">Featured programs</h2>
        <div className="program-grid">
          {featured.map((card) => (
            <ProgramCard card={card} key={card.slug} showContacts={false} />
          ))}
        </div>
        <div className="mt-7 max-sm:mt-4 grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-line bg-line md:grid-cols-4">
          {(
            [
              ["Grants", stats.grants, "grant"],
              ["Fellowships", stats.fellowships, "fellowship"],
              ["Accelerators", stats.accelerators, "accelerator"],
              ["VC funds", stats.venture, "venture"],
            ] as const
          ).map(([label, n, type]) => (
            <Link
              key={type}
              href={`/funding/${TYPE_TOPIC[type]}`}
              className="flex flex-wrap items-center justify-between gap-1 bg-bg px-3 py-3 text-sm hover:bg-surface-2 max-[370px]:flex-col max-[370px]:items-start sm:px-6 sm:py-4 sm:text-base"
            >
              {label} <span className="font-mono text-sm text-muted">{n} ↗</span>
            </Link>
          ))}
        </div>
      </section>
      <HowItWorks programs={demoPrograms} />
      <section id="faq" className="scroll-mt-16 border-t border-line">
        <div className="mx-auto grid max-w-6xl gap-8 px-5 py-16 max-sm:gap-4 max-sm:py-10 md:grid-cols-[1fr_2fr] md:py-22">
          <h2 className="section-title">Common questions</h2>
          <Faq />
        </div>
      </section>
    </>
  );
}
