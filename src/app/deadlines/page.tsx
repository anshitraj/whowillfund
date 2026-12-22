import type { Metadata } from "next";
import { cacheLife, cacheTag } from "next/cache";
import Link from "next/link";
import { JsonLd } from "@/components/json-ld";
import { WhoCanApply } from "@/components/places";
import { DeadlineValue } from "@/components/program-phase";
import { programPhase } from "@/lib/deadline";
import { getProgramCards, PROGRAMS_TAG } from "@/lib/programs";
import { itemList } from "@/lib/seo";
import { TYPE_LABEL, type ProgramCard } from "@/lib/types";

export const metadata: Metadata = {
  title: "Upcoming startup grant and accelerator deadlines",
  description: "Startup grants, fellowships and accelerators with a published closing date, soonest first. Amounts, who can apply and official links.",
};

async function getDeadlines() {
  "use cache";
  cacheLife("hours");
  cacheTag(PROGRAMS_TAG);
  const now = new Date();
  const open = (await getProgramCards())
    .filter((p) => p.deadline && programPhase(p, now).phase === "active")
    .sort((a, b) => a.deadline!.localeCompare(b.deadline!));
  const months = new Map<string, ProgramCard[]>();
  for (const p of open) {
    const month = new Date(`${p.deadline!.slice(0, 10)}T00:00:00Z`).toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });
    months.set(month, [...(months.get(month) ?? []), p]);
  }
  return { open, months: [...months] };
}

export default async function DeadlinesPage() {
  const { open, months } = await getDeadlines();
  return (
    <div className="mx-auto max-w-6xl px-5 pt-7 pb-14 sm:pt-12 sm:pb-24">
      <JsonLd graph={[itemList(open, "Upcoming startup funding deadlines")]} />
      <h1 className="font-display text-[26px] leading-tight sm:leading-normal font-medium tracking-tight sm:text-[42px]">Startup funding deadlines</h1>
      <p className="mt-2 max-w-2xl text-muted max-sm:text-[15px]">
        {open.length} open programs with a published closing date, soonest first. Confirm the date on the official page before applying.
      </p>
      {months.map(([month, programs]) => (
        <section key={month} className="mt-10 max-sm:mt-7">
          <h2 className="mb-2 font-display text-xl max-sm:text-lg font-medium tracking-tight">{month}</h2>
          <ul className="divide-y divide-line border-y border-line">
            {programs.map((p) => (
              <li key={p.slug} className="grid gap-x-6 gap-y-2 py-4 max-sm:grid-cols-[minmax(0,1fr)_auto] max-sm:gap-x-4 max-sm:gap-y-1 max-sm:py-3 sm:grid-cols-[2fr_1.3fr_1.3fr_1fr]">
                <div className="min-w-0">
                  <Link href={`/p/${p.slug}`} prefetch={false} className="font-medium hover:underline">{p.name}</Link>
                  <p className="text-sm text-muted max-sm:text-xs">{TYPE_LABEL[p.type]}</p>
                </div>
                <p className="min-w-0 font-mono text-sm max-sm:order-3 max-sm:text-xs max-sm:leading-5">{p.amount}</p>
                <div className="min-w-0 text-sm max-sm:order-4 max-sm:justify-self-end max-sm:max-w-36 max-sm:text-xs max-sm:leading-5"><WhoCanApply p={p} /></div>
                <div className="text-sm max-sm:order-2 max-sm:text-right max-sm:text-[13px]"><DeadlineValue p={p} /></div>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
