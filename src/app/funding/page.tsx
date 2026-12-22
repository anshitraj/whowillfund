import type { Metadata } from "next";
import Link from "next/link";
import { getProgramCards } from "@/lib/programs";
import { liveTopics, type Topic } from "@/lib/topics";

export const metadata: Metadata = {
  title: "Startup funding by topic",
  description: "Startup grants, fellowships, accelerators and VC funds grouped by type, sector and founder. Free.",
};

const GROUPS: [Topic["group"], string][] = [
  ["Type", "By funding type"], ["Founder", "By founder and stage"], ["Sector", "By sector"], ["Sector grants", "Grants by sector"],
];

export default async function FundingPage() {
  const cards = await getProgramCards();
  const topics = liveTopics(cards);
  return (
    <div className="mx-auto max-w-6xl px-5 pt-7 pb-14 sm:pt-12 sm:pb-24">
      <h1 className="font-display text-[26px] leading-tight sm:leading-normal font-medium tracking-tight sm:text-[42px]">Funding by topic</h1>
      <p className="mt-2 max-w-2xl text-muted max-sm:text-[15px]">
        Or browse <Link href="/countries" className="underline underline-offset-4 hover:text-fg">by country</Link>,{" "}
        <Link href="/deadlines" className="underline underline-offset-4 hover:text-fg">by deadline</Link> or{" "}
        <Link href="/programs/all" className="underline underline-offset-4 hover:text-fg">see every program</Link>.
      </p>
      {GROUPS.map(([group, title]) => (
        <section key={group} className="mt-10 max-sm:mt-7">
          <h2 className="mb-4 max-sm:mb-2.5 font-display text-xl max-sm:text-lg font-medium tracking-tight">{title}</h2>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 max-sm:gap-0 max-sm:divide-y max-sm:divide-line max-sm:rounded-xl max-sm:border max-sm:border-line">
            {topics.filter((t) => t.group === group).map((t) => (
              <li key={t.slug}>
                <Link href={`/funding/${t.slug}`} prefetch={false} className="flex items-center justify-between gap-3 rounded-2xl border border-line px-5 py-4 transition-colors hover:border-fg max-sm:rounded-none max-sm:border-0 max-sm:px-3.5 max-sm:py-2.5">
                  <span className="font-display text-lg font-medium max-sm:text-[15px] tracking-tight">{t.title}</span>
                  <span className="font-mono text-sm text-muted">{cards.filter(t.match).length}<span className="sr-only"> programs</span></span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
