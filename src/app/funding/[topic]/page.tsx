import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Browse } from "@/app/programs/browse";
import { JsonLd } from "@/components/json-ld";
import { ProgramCardSkeleton } from "@/components/program-card";
import { SEED_PROGRAMS } from "@/data/programs";
import { getListPreview, getProgramCards } from "@/lib/programs";
import { breadcrumbs, itemList } from "@/lib/seo";
import { liveTopics, MIN_PROGRAMS, topicBySlug } from "@/lib/topics";
import { TYPE_PLURAL, type ProgramCard, type ProgramType } from "@/lib/types";

export function generateStaticParams() {
  return liveTopics(SEED_PROGRAMS).map((t) => ({ topic: t.slug }));
}

async function load(slug: string) {
  const topic = topicBySlug(slug);
  if (!topic) return null;
  const all = await getProgramCards();
  const cards = all.filter(topic.match);
  return cards.length < MIN_PROGRAMS ? null : { topic, cards, related: liveTopics(all).filter((t) => t.slug !== slug) };
}

/** Counts and names taken straight from the listings, so the text can never drift from the data. */
function answer(title: string, cards: ProgramCard[]) {
  const open = cards.filter((c) => c.status !== "closed");
  const types = (Object.keys(TYPE_PLURAL) as ProgramType[])
    .map((type) => [open.filter((c) => c.type === type).length, type] as const)
    .filter(([n]) => n > 0)
    .map(([n, type]) => `${n} ${n === 1 ? (type === "venture" ? "VC fund" : type) : TYPE_PLURAL[type].replace(/^[A-Z](?=[a-z])/, (x) => x.toLowerCase())}`);
  const free = open.filter((c) => c.equity === "None").length;
  const biggest = [...open].filter((c) => c.amountUsd).sort((a, b) => b.amountUsd! - a.amountUsd!).slice(0, 3);
  return [
    `${title}: ${open.length} programs you can look at now${types.length > 1 ? `, including ${types.join(", ")}` : ""}.`,
    free > 0 && `${free} of them ${free === 1 ? "takes" : "take"} no equity.`,
    biggest.length > 0 && `Largest listed amounts: ${biggest.map((c) => `${c.name} (${c.amount})`).join(", ")}.`,
  ].filter(Boolean).join(" ");
}

export async function generateMetadata({ params }: PageProps<"/funding/[topic]">): Promise<Metadata> {
  const data = await load((await params).topic);
  if (!data) return { title: "Topic not found" };
  return {
    title: `${data.topic.title}: ${data.cards.length} programs, amounts and deadlines`,
    description: `Compare ${data.cards.length} programs by amount, equity, who can apply and deadline. Every listing links to the official application page. Free, no sign-up.`,
  };
}

export default function TopicPage({ params }: PageProps<"/funding/[topic]">) {
  return (
    <div className="mx-auto max-w-6xl px-5 pt-7 pb-14 sm:pt-12 sm:pb-24">
      <Suspense fallback={<div className="program-grid"><ProgramCardSkeleton /></div>}>
        <TopicContent params={params} />
      </Suspense>
    </div>
  );
}

async function TopicContent({ params }: { params: Promise<{ topic: string }> }) {
  const data = await load((await params).topic);
  if (!data) notFound();
  const { topic, cards, related } = data;
  const list = await getListPreview({ topic: topic.slug });
  return (
    <>
      <JsonLd
        graph={[
          breadcrumbs([["Home", "/"], ["Funding by topic", "/funding"], [topic.title, `/funding/${topic.slug}`]]),
          itemList(cards, topic.title),
        ]}
      />
      <Link href="/funding" className="text-sm text-muted hover:text-fg">← All topics</Link>
      <h1 className="mt-4 font-display text-[26px] leading-tight sm:leading-normal font-medium tracking-tight sm:text-[42px]">{topic.title}</h1>
      <p className="mt-2 max-w-3xl leading-relaxed text-muted max-sm:text-sm">{answer(topic.title, cards)}</p>
      <div className="mt-6 max-sm:mt-4">
        <Browse {...list} scope={{ topic: topic.slug }} />
      </div>
      <h2 className="section-title mt-16 mb-5 max-sm:mt-10 max-sm:mb-3">Related topics</h2>
      <ul className="flex flex-wrap gap-2">
        {related.map((t) => (
          <li key={t.slug}>
            <Link href={`/funding/${t.slug}`} prefetch={false} className="block rounded-lg border border-line px-3.5 py-2 text-sm hover:border-fg">
              {t.title}
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
