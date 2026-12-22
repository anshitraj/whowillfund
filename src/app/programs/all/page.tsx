import type { Metadata } from "next";
import Link from "next/link";
import { getProgramCards } from "@/lib/programs";
import { PROGRAM_TYPES, TYPE_PLURAL } from "@/lib/types";

export const metadata: Metadata = {
  title: "All startup funding programs, A to Z",
  description: "The full list of startup grants, fellowships, accelerators and VC funds in the index, with amounts.",
};

/** Plain links to every listing. The main browser loads more on click, which crawlers do not do. */
export default async function AllProgramsPage() {
  const cards = await getProgramCards();
  return (
    <div className="mx-auto max-w-6xl px-5 pt-7 pb-14 sm:pt-12 sm:pb-24">
      <h1 className="font-display text-[26px] leading-tight sm:leading-normal font-medium tracking-tight sm:text-[42px]">All programs, A to Z</h1>
      <p className="mt-2 max-w-2xl text-muted max-sm:text-[15px]">
        {cards.length} programs. To filter by sector, stage or country, use the{" "}
        <Link href="/programs" className="underline underline-offset-4 hover:text-fg">program search</Link>.
      </p>
      {PROGRAM_TYPES.map((type) => (
        <section key={type} className="mt-10">
          <h2 className="mb-4 font-display text-xl font-medium tracking-tight">{TYPE_PLURAL[type]}</h2>
          <ul className="gap-x-8 text-sm sm:columns-2 lg:columns-3">
            {cards.filter((c) => c.type === type).sort((a, b) => a.name.localeCompare(b.name, "en")).map((c) => (
              <li key={c.slug} className="break-inside-avoid py-1.5">
                <Link href={`/p/${c.slug}`} prefetch={false} className="hover:underline">{c.name}</Link>{" "}
                <span className="text-muted">{c.amount}</span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
