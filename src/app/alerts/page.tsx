import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

export const metadata: Metadata = { title: "Email alerts", robots: { index: false } };

export default function AlertsPage({ searchParams }: PageProps<"/alerts">) {
  return (
    <div className="mx-auto max-w-xl px-5 pt-14 pb-24">
      <Suspense fallback={<div className="skeleton h-40 rounded-xl" />}>
        <Unsubscribe searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

// The link in the email only opens this page. Turning alerts off takes a click, so link scanners can't do it.
async function Unsubscribe({ searchParams }: Pick<PageProps<"/alerts">, "searchParams">) {
  const { token, off } = await searchParams;
  const done = off === "1";
  return (
    <>
      <h1 className="font-display text-4xl font-medium tracking-tight">{done ? "Email alerts are off" : "Turn off email alerts?"}</h1>
      <p className="mt-3 leading-relaxed text-muted">
        {done
          ? "We won’t email you about new matches or deadlines. You can turn alerts back on from your dashboard."
          : "You’ll stop getting emails about new matches and deadlines. Your plan and drafts stay the same."}
      </p>
      {!done && typeof token === "string" && (
        <form method="post" action={`/api/alerts?token=${encodeURIComponent(token)}`} className="mt-6">
          <button className="action action-dark">Turn off alerts</button>
        </form>
      )}
      <Link href="/dashboard" className="mt-6 inline-block text-sm text-muted underline underline-offset-4">
        Open dashboard
      </Link>
    </>
  );
}
