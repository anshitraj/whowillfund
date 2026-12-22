import { JsonLd } from "@/components/json-ld";
import { programFacts, programJsonLd } from "@/lib/seo";
import { TYPE_TOPIC } from "@/lib/topics";
import type { Metadata } from "next";
import Link from "next/link";
import { Flag, WhoCanApply } from "@/components/places";
import { DeadlineValue, RailActions } from "@/components/program-phase";
import { countrySlug, placeFlag, placeName, placesOf } from "@/lib/countries";
import { notFound, permanentRedirect } from "next/navigation";
import { programId } from "@/lib/program-identity";
import { Suspense } from "react";
import { DomainSearch } from "@/components/domain-search";
import { ContactUnlock } from "@/components/contact-unlock";
import { programForViewer } from "@/lib/program-contacts";
import { Chip, hostOf, Logo, ProgramBand, ProgramCard, ProgramTags, stageRange } from "@/components/program-card";
import { benefits, considerations, partnerOffers } from "@/lib/program-details";
import { SEED_PROGRAMS } from "@/data/programs";
import { getAllPrograms, getProgram, toCard } from "@/lib/programs";
import { AUDIENCE_LABEL, TYPE_PLURAL, TYPE_LABEL } from "@/lib/types";

export function generateStaticParams() {
  return SEED_PROGRAMS.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: PageProps<"/p/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const p = await getProgram(slug);
  if (!p) return { title: "Program not found" };
  return {
    title:
      p.amount.length <= 24 ? `${p.name} — ${TYPE_LABEL[p.type]} (${p.amount})` : `${p.name} — ${TYPE_LABEL[p.type]}`,
    description: programFacts(p),
  };
}

export default function ProgramPage({ params }: PageProps<"/p/[slug]">) {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <Detail params={params} />
    </Suspense>
  );
}

async function Detail({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (slug !== programId(slug)) permanentRedirect(`/p/${programId(slug)}`);
  const record = await getProgram(slug);
  if (!record) notFound();
  const p = programForViewer(record);

  const all = await getAllPrograms();
  const similar = all
    .filter(
      (o) =>
        o.slug !== p.slug &&
        o.status !== "closed" &&
        o.type === p.type &&
        (p.sectors.length === 0 || o.sectors.some((s) => p.sectors.includes(s))) &&
        o.stages.some((s) => p.stages.includes(s)),
    )
    .slice(0, 3);

  const offers = partnerOffers(p);
  const sections = [
    { id: "benefits", label: "Benefits", title: "What you get", items: benefits(p) },
    { id: "trade-offs", label: "Trade-offs", title: "Things to consider", items: considerations(p) },
    { id: "eligibility", label: "Eligibility", title: "Who can apply", items: [] },
    { id: "requirements", label: "How to apply", title: "What to prepare", items: p.requirements },
    { id: "contact", label: "Contact", title: "Links and contacts", items: [] },
  ];
  const actions = { p, slug, applyUrl: p.applyUrl, venture: p.type === "venture" };
  const logo = { slug, name: p.name, url: p.website };
  return (
    <>
      <JsonLd
        graph={programJsonLd(p, [
          ["Home", "/"], ["Programs", "/programs"],
          [TYPE_PLURAL[p.type], `/funding/${TYPE_TOPIC[p.type]}`], [p.name, `/p/${p.slug}`],
        ])}
      />
      <ProgramBand card={p}>
        <nav className="mx-auto flex min-h-34 max-w-6xl flex-wrap items-start gap-x-3 px-5 pt-6 pb-14 text-sm max-sm:min-h-0 max-sm:gap-x-2 max-sm:pt-4 max-sm:pb-14 max-sm:text-[13px] font-medium text-white sm:min-h-40">
          <Link href="/" className="hover:underline">
            Home
          </Link>{" "}
          /
          <Link href="/programs" className="hover:underline">
            Programs
          </Link>{" "}
          /
          <Link href={`/funding/${TYPE_TOPIC[p.type]}`} className="hover:underline">
            {TYPE_PLURAL[p.type]}
          </Link>
        </nav>
      </ProgramBand>
      <div className="mx-auto max-w-6xl px-5">
        <div className="flex items-start justify-between gap-5">
          <div className="relative -mt-10 rounded-2xl bg-bg p-1 max-sm:-mt-8 max-sm:[&>span]:size-[60px]! max-sm:[&_svg]:size-full max-sm:[&_img]:h-auto">
            <Logo {...logo} size={88} />
          </div>
          <div className="mt-5 max-sm:mt-2.5 max-w-[65%] text-right">
            <p
              className={`font-mono font-semibold tracking-tighter ${p.amount.length > 24 ? "text-sm sm:text-xl" : "text-lg sm:text-4xl"}`}
            >
              {p.amount}
            </p>
            <span className="eyebrow">{p.equity === "None" ? "Non-dilutive funding" : "Funding"}</span>
          </div>
        </div>
        <header className="mt-6 max-sm:mt-3 max-w-4xl pb-9 max-sm:pb-5">
          <a href={p.website} target="_blank" rel="noopener noreferrer" className="eyebrow hover:underline">
            {p.org === p.name ? hostOf(p.website) : p.org} ↗
          </a>
          <h1 className="mt-3 max-sm:mt-1 font-display text-[clamp(2rem,4vw,3.7rem)] max-sm:text-[26px] leading-[1.07] font-semibold tracking-[-.045em]">
            {p.name}
          </h1>
          <p className="mt-4 mb-5 max-w-3xl text-lg leading-relaxed max-sm:mt-2 max-sm:mb-3.5 max-sm:text-[15px] max-sm:leading-normal text-muted">{p.summary}</p>
          <ProgramTags card={p} full />
          <div className="mt-6 max-sm:mt-4">
            <RailActions {...actions} compact />
          </div>
        </header>
      </div>

      <div className="border-y border-line">
        <dl className="mx-auto grid max-w-6xl grid-cols-2 gap-6 max-sm:gap-x-3 max-sm:gap-y-4 px-5 py-6 max-sm:py-5 max-md:[&>div:last-child]:col-span-2 md:grid-cols-5">
          <Stat label="Type">{TYPE_LABEL[p.type]}</Stat>
          <Stat label="Stage">{stageRange(p.stages)}</Stat>
          <Stat label="Who can apply">
            <WhoCanApply p={p} full />
          </Stat>
          <Stat label="Equity">{p.equity}</Stat>
          <Stat label="Deadline">
            <DeadlineValue p={p} />
          </Stat>
        </dl>
      </div>

      <div className="mx-auto grid max-w-6xl gap-10 px-5 py-12 max-sm:gap-7 max-sm:py-7 lg:grid-cols-[1fr_340px] lg:gap-20 lg:py-16">
        <div className="min-w-0 divide-y divide-line">
          {sections.map(({ id, label, title, items }, i) => (
            <section key={id} id={id} className="scroll-mt-20 py-9 max-sm:py-6 first:pt-0 last:pb-0">
              <p className="mb-3 max-sm:mb-1 font-mono text-sm max-sm:text-xs text-muted">
                0{i + 1} — {label}
              </p>
              <h2 className="section-title mb-5 max-sm:mb-3">{title}</h2>
              {items.length > 0 && (
                <ul className="space-y-3 max-sm:space-y-2 text-[15px] leading-relaxed max-sm:leading-normal text-muted sm:text-lg">
                  {items.map((item) => (
                    <li key={item} className="flex items-start gap-3">
                      {id === "benefits" ? (
                        <svg className="mt-1 max-sm:mt-0.5 size-5 max-sm:size-4.5 shrink-0 text-emerald-600" viewBox="0 0 20 20" aria-hidden>
                          <circle cx="10" cy="10" r="10" fill="currentColor" />
                          <path
                            d="m5.5 10 3 3 6-6"
                            fill="none"
                            stroke="white"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                      ) : id === "trade-offs" ? (
                        <svg
                          className="mt-1 max-sm:mt-0.5 size-5 max-sm:size-4.5 shrink-0 text-amber-700"
                          viewBox="0 0 20 20"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.7"
                          aria-hidden
                        >
                          <circle cx="10" cy="10" r="8.5" />
                          <path d="M10 5.8v5M10 14v.15" strokeLinecap="round" />
                        </svg>
                      ) : (
                        <span aria-hidden>•</span>
                      )}
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              )}
              {id === "benefits" && offers.providers.length > 0 && (
                <div className="mt-8 max-sm:mt-5">
                  <div className="mb-4 max-sm:mb-2.5 flex flex-wrap items-baseline justify-between gap-2">
                    <h3 className="font-display text-xl max-sm:text-lg font-semibold tracking-tight">Partner perks</h3>
                    <a
                      href={offers.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-sm text-muted underline underline-offset-4 hover:text-fg"
                    >
                      Program details ↗
                    </a>
                  </div>
                  <ul
                    className={
                      offers.terms
                        ? "divide-y divide-line border-y border-line"
                        : "grid grid-cols-2 gap-x-3 gap-y-4 sm:grid-cols-3"
                    }
                  >
                    {offers.providers.map(({ name, file }) => (
                      <li
                        key={name}
                        className={
                          offers.terms ? "flex flex-col gap-1 py-3 sm:flex-row sm:items-center sm:justify-between" : ""
                        }
                      >
                        <span className="flex items-center gap-2.5 text-sm font-medium">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={`/marks/${file}`}
                            alt=""
                            width={30}
                            height={30}
                            className="size-7 shrink-0 object-contain"
                          />
                          {name}
                        </span>
                        {offers.terms && <span className="text-sm text-muted max-sm:pl-[38px]">{offers.terms}</span>}
                      </li>
                    ))}
                  </ul>
                  <p className="mt-4 text-sm text-muted">
                    Each partner sets its own eligibility rules and credit limits.
                  </p>
                </div>
              )}
              {id === "trade-offs" && slug === "y-combinator" && (
                <a
                  href="https://www.ycombinator.com/deal"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-4 inline-block text-sm underline underline-offset-4"
                >
                  Read YC’s investment terms ↗
                </a>
              )}
              {id === "benefits" && p.notability && !p.notability.startsWith("Found by crawler") && (
                <p className="mt-5 max-sm:mt-3 max-sm:text-[15px] leading-relaxed text-muted">{p.notability}</p>
              )}
              {id === "eligibility" && (
                <>
                  <p className="text-[15px] leading-relaxed text-muted sm:text-lg">
                    {p.eligibilityNote ||
                      `Stage: ${stageRange(p.stages)}. Open to: ${placesOf(p).map(placeName).join(", ")}.`}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {placesOf(p).map((place) => {
                      const code = placeFlag(place);
                      if (!code) return <Chip key={place}>{placeName(place)}</Chip>;
                      return (
                        <Link key={place} href={`/countries/${countrySlug(code)}`} className="hover:underline">
                          <Chip>
                            <span className="flex items-center gap-1.5">
                              <Flag code={code} width={18} /> {placeName(place)}
                            </span>
                          </Chip>
                        </Link>
                      );
                    })}
                    {p.audience?.map((a) => (
                      <Chip key={a}>{AUDIENCE_LABEL[a]}</Chip>
                    ))}
                  </div>
                </>
              )}
              {id === "contact" && (
                <>
                  <ContactUnlock program={p} />
                  <div className="flex flex-wrap gap-3">
                    {p.contacts.map((c) => (
                      <a
                        key={c.url}
                        href={c.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="max-w-full rounded-lg border border-line-strong px-4 py-2 text-sm wrap-anywhere hover:border-fg"
                      >
                        {c.label} ↗
                      </a>
                    ))}
                  </div>
                  <p className="mt-6 text-sm text-subtle">
                    <a href={p.sourceUrl || p.website} className="underline" target="_blank" rel="noopener noreferrer">
                      Source
                    </a>
                    {" · "}Last checked {p.lastVerified}. Confirm the terms before applying.
                  </p>
                </>
              )}
            </section>
          ))}
        </div>
        <aside className="min-w-0 space-y-5 lg:sticky lg:top-22 lg:self-start">
          <div className="rounded-2xl border border-line p-6 max-sm:hidden">
            <div className="mb-5 flex items-center gap-4">
              <Logo {...logo} size={44} />
              <div>
                <p className="eyebrow">{p.name}</p>
                <p className="mt-1 font-mono font-medium">{p.amount}</p>
              </div>
            </div>
            <RailActions {...actions} />
          </div>
          <nav className="hidden rounded-2xl border border-line p-6 lg:block">
            <p className="eyebrow mb-3">On this page</p>
            {sections.map(({ id, label }, i) => (
              <a className="block py-1.5 text-muted hover:text-fg" key={id} href={`#${id}`}>
                <span className="mr-3 font-mono text-xs">0{i + 1}</span>
                {label}
              </a>
            ))}
          </nav>
          <div className="rounded-2xl border border-line p-6 max-sm:p-4">
            <p className="mb-4 max-sm:mb-2.5 font-medium">Find your matches</p>
            <DomainSearch size="md" />
          </div>
        </aside>
      </div>
      {similar.length > 0 && (
        <section className="mx-auto max-w-6xl px-5 pb-20 max-sm:pb-12">
          <h2 className="section-title mb-6 max-sm:mb-3.5">Similar programs</h2>
          <div className="program-grid">
            {similar.map((o) => (
              <ProgramCard key={o.slug} card={toCard(o)} />
            ))}
          </div>
        </section>
      )}
    </>
  );
}

function Stat({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="eyebrow">{label}</dt>
      <dd className="mt-1 max-sm:mt-0 font-mono text-sm max-sm:text-[13px] font-medium">{children}</dd>
    </div>
  );
}

function DetailSkeleton() {
  return (
    <div className="mx-auto max-w-6xl px-5 pt-8 pb-24">
      <div className="skeleton h-4 w-40 rounded" />
      <div className="mt-8 flex gap-4">
        <div className="skeleton size-14 rounded-lg" />
        <div className="flex-1 space-y-3">
          <div className="skeleton h-4 w-32 rounded" />
          <div className="skeleton h-8 w-2/3 rounded" />
        </div>
      </div>
      <div className="skeleton mt-8 h-32 rounded-xl" />
    </div>
  );
}
