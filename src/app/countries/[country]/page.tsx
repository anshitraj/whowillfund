import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Browse } from "@/app/programs/browse";
import { Flag } from "@/components/places";
import { JsonLd } from "@/components/json-ld";
import { ProgramCardSkeleton } from "@/components/program-card";
import { SEED_PROGRAMS } from "@/data/programs";
import { COUNTRIES, countryFromSlug, countrySlug, inSentence, programsIn } from "@/lib/countries";
import { getCountryStats, getListPreview, getProgramCards } from "@/lib/programs";
import { breadcrumbs, itemList } from "@/lib/seo";

export function generateStaticParams() {
  return Object.keys(COUNTRIES)
    .filter((code) => programsIn(SEED_PROGRAMS, code).length > 0)
    .map((code) => ({ country: countrySlug(code) }));
}

export async function generateMetadata({ params }: PageProps<"/countries/[country]">): Promise<Metadata> {
  const code = countryFromSlug((await params).country);
  if (!code) return { title: "Country not found" };
  const stats = (await getCountryStats()).countries.find((c) => c.code === code);
  return {
    title: `Startup funding in ${inSentence(code)}: grants, accelerators and VC funds`,
    description: `${stats?.count ?? 0} grants, fellowships, accelerators and VC funds open to founders in ${inSentence(code)}. Compare amounts, who can apply and deadlines. Free.`,
    // Pages that only repeat a region's programs would be near copies of each other.
    ...(stats?.own ? {} : { robots: { index: false, follow: true } }),
  };
}

export default function CountryPage({ params }: PageProps<"/countries/[country]">) {
  return (
    <div className="mx-auto max-w-6xl px-5 pt-7 pb-14 sm:pt-12 sm:pb-24">
      <Suspense
        fallback={
          <div className="program-grid">
            <ProgramCardSkeleton />
          </div>
        }
      >
        <Country params={params} />
      </Suspense>
    </div>
  );
}

async function Country({ params }: { params: Promise<{ country: string }> }) {
  const code = countryFromSlug((await params).country);
  if (!code) notFound();
  const [all, { worldwide }, list] = await Promise.all([
    getProgramCards(),
    getCountryStats(),
    getListPreview({ country: code }),
  ]);
  const cards = programsIn(all, code);
  if (!cards.length) notFound();
  return (
    <>
      <JsonLd
        graph={[
          breadcrumbs([["Home", "/"], ["Countries", "/countries"], [COUNTRIES[code], `/countries/${countrySlug(code)}`]]),
          itemList(cards, `Startup funding in ${inSentence(code)}`),
        ]}
      />
      <Link href="/countries" className="text-sm text-muted hover:text-fg">
        ← All countries
      </Link>
      <h1 className="mt-4 flex items-center gap-4 max-sm:gap-3 font-display text-[26px] leading-tight sm:leading-normal font-medium tracking-tight sm:text-[42px]">
        <Flag code={code} width={48} /> Startup funding in {inSentence(code)}
      </h1>
      <p className="mt-2 max-w-2xl text-muted max-sm:text-[15px]">
        {cards.length} {cards.length === 1 ? "program" : "programs"} for founders here, plus{" "}
        <Link href={`/programs?country=${code}`} className="underline underline-offset-4 hover:text-fg">
          {worldwide} open worldwide
        </Link>
        .
      </p>
      <div className="mt-6 max-sm:mt-4">
        <Browse {...list} scope={{ country: code }} />
      </div>
    </>
  );
}
