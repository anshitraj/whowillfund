import type { Metadata } from "next";
import Link from "next/link";
import { Flag } from "@/components/places";
import { countrySlug } from "@/lib/countries";
import { getCountryStats } from "@/lib/programs";

export const metadata: Metadata = {
  title: "Startup funding by country",
  description: "Find startup grants, fellowships, accelerators and VC funds open to founders in your country. Free.",
};

export default async function CountriesPage() {
  const { countries, worldwide } = await getCountryStats();
  return (
    <div className="mx-auto max-w-6xl px-5 pt-12 pb-24">
      <h1 className="font-display text-[34px] font-medium tracking-tight sm:text-[42px]">Countries</h1>
      <p className="mt-2 max-w-2xl text-muted">
        Programs for founders in {countries.filter((c) => c.code !== "EU").length} countries, plus{" "}
        <Link href="/programs" className="underline underline-offset-4 hover:text-fg">
          {worldwide} open worldwide
        </Link>
        . Counts include region-wide programs. Countries with the most programs of their own come first.
      </p>
      <ul className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {countries.map(({ code, name, count }) => (
          <li key={code}>
            <Link
              href={`/countries/${countrySlug(code)}`}
              prefetch={false}
              className="flex items-center gap-3.5 rounded-2xl border border-line px-5 py-4 transition-colors hover:border-fg"
            >
              <Flag code={code} width={30} />
              <span className="min-w-0 flex-1 font-display text-lg font-medium tracking-tight">{name}</span>
              <span className="font-mono text-sm text-muted">
                {count}
                <span className="sr-only"> {count === 1 ? "program" : "programs"}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
