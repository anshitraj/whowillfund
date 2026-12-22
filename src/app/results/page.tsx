import type { Metadata } from "next";
import { Suspense } from "react";
import { MatchLoader } from "@/components/brand-loader";
import { ResultsView } from "@/components/results-view";
import { getIndexStats } from "@/lib/programs";

export const metadata: Metadata = {
  title: "Your funding matches",
  robots: { index: false },
};

export default async function ResultsPage() {
  const { total } = await getIndexStats();
  return (
    <Suspense fallback={<MatchLoader total={total} />}>
      <ResultsView total={total} />
    </Suspense>
  );
}
