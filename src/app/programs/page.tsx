import type { Metadata } from "next";
import { getIndexStats, getProgramCards } from "@/lib/programs";
import { Browse } from "./browse";

export const metadata: Metadata = {
  title: "Browse grants, fellowships, accelerators & VC funds",
  description:
    "Every startup grant, fellowship, accelerator and VC fund in one searchable list. Filter by sector, stage and country. Free.",
};

export default async function ProgramsPage() {
  const [cards, stats] = await Promise.all([getProgramCards(), getIndexStats()]);
  return (
    <div className="mx-auto max-w-6xl px-5 pt-12 pb-24">
      <div className="animate-fade-up">
        <h1 className="font-display text-[34px] font-medium tracking-tight sm:text-[42px]">Funding programs</h1>
        <p className="mt-2 max-w-2xl text-muted">{stats.total} grants, fellowships, accelerators and VC funds.</p>
      </div>
      <div className="mt-6">
        <Browse cards={cards} />
      </div>
    </div>
  );
}
