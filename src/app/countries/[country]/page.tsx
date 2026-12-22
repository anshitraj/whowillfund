import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Browse } from "@/app/programs/browse";
import { Flag } from "@/components/places";
import { ProgramCardSkeleton } from "@/components/program-card";
import { SEED_PROGRAMS } from "@/data/programs";
import { COUNTRIES, countryFromSlug, countrySlug, programsIn } from "@/lib/countries";
import { getCountryStats, getProgramCards } from "@/lib/programs";

export function generateStaticParams() {
  return Object.keys(COUNTRIES)
    .filter((code) => programsIn(SEED_PROGRAMS, code).length > 0)
    .map((code) => ({ country: countrySlug(code) }));
}

export async function generateMetadata({ params }: PageProps<"/countries/[country]">): Promise<Metadata> {
  const code = countryFromSlug((await params).country);
  if (!code) return { title: "Country not found" };
  return {
    title: `${COUNTRIES[code]}: startup grants, accelerators and VC funds`,
    description: `Startup grants, fellowships, accelerators and VC funds for founders. Country: ${COUNTRIES[code]}. See who can apply, amounts and deadlines.`,
  };
}

export default function CountryPage({ params }: PageProps<"/countries/[country]">) {
  return (
    <div className="mx-auto max-w-6xl px-5 pt-12 pb-24">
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
  const [all, { worldwide }] = await Promise.all([getProgramCards(), getCountryStats()]);
  const cards = programsIn(all, code);
  if (!cards.length) notFound();
  return (
    <>
      <Link href="/countries" className="text-sm text-muted hover:text-fg">
        ← All countries
      </Link>
      <h1 className="mt-4 flex items-center gap-4 font-display text-[34px] font-medium tracking-tight sm:text-[42px]">
        <Flag code={code} width={48} /> {COUNTRIES[code]}
      </h1>
      <p className="mt-2 max-w-2xl text-muted">
        {cards.length} {cards.length === 1 ? "program" : "programs"} for founders here, plus{" "}
        <Link href={`/programs?country=${code}`} className="underline underline-offset-4 hover:text-fg">
          {worldwide} open worldwide
        </Link>
        .
      </p>
      <div className="mt-6">
        <Browse cards={cards} scoped />
      </div>
    </>
  );
}
