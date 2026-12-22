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
    <div className="mx-auto max-w-6xl px-5 pt-12 pb-24">
      <h1 className="font-display text-[34px] font-medium tracking-tight sm:text-[42px]">Funding by topic</h1>
      <p className="mt-2 max-w-2xl text-muted">
        Or browse <Link href="/countries" className="underline underline-offset-4 hover:text-fg">by country</Link>,{" "}
        <Link href="/deadlines" className="underline underline-offset-4 hover:text-fg">by deadline</Link> or{" "}
        <Link href="/programs/all" className="underline underline-offset-4 hover:text-fg">see every program</Link>.
      </p>
      {GROUPS.map(([group, title]) => (
        <section key={group} className="mt-10">
          <h2 className="mb-4 font-display text-xl font-medium tracking-tight">{title}</h2>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {topics.filter((t) => t.group === group).map((t) => (
              <li key={t.slug}>
                <Link href={`/funding/${t.slug}`} prefetch={false} className="flex items-center justify-between gap-3 rounded-2xl border border-line px-5 py-4 transition-colors hover:border-fg">
                  <span className="font-display text-lg font-medium tracking-tight">{t.title}</span>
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
