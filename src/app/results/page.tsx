import type { Metadata } from "next";
import { Suspense } from "react";
import { MatchLoader } from "@/components/brand-loader";
import { ResultsView } from "@/components/results-view";
import { getProgramCards } from "@/lib/programs";

export const metadata: Metadata = {
  title: "Your funding matches",
  robots: { index: false },
};

export default async function ResultsPage() {
  const cards = await getProgramCards();
  return (
    <Suspense fallback={<MatchLoader total={cards.length} />}>
      <ResultsView cards={cards} />
    </Suspense>
  );
}
