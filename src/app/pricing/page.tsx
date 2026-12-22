import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PACKS } from "@/lib/credit-packs";
import { PricingNotice } from "./notice";
import { checkoutReady } from "@/lib/billing";
import { CheckoutForm } from "@/components/checkout-form";

export const metadata: Metadata = {
  title: "Pricing",
  description:
    "Your first application is free. Buy 15 application credits for $4.99 or unlimited applications for life for $19 with a one-time payment.",
};

export default function PricingPage() {
  return (
    <div className="mx-auto max-w-[1120px] px-5 pt-8 pb-14 sm:pb-24 sm:pt-20">
      <header className="mx-auto max-w-3xl text-center">
        <h1 className="font-display text-[clamp(2.1rem,4.7vw,3.75rem)] max-sm:text-[27px] leading-[1.08] font-semibold tracking-[-.045em]">
          Your first application is free.
        </h1>
        <p className="mx-auto mt-5 max-w-xl text-lg max-sm:mt-2.5 max-sm:text-[15px] text-balance text-muted">
          Prepare a pitch or application for each program. Pay per program or get unlimited access for life.
        </p>
      </header>
      <Suspense fallback={null}>
        <PricingNotice />
      </Suspense>
      <div className="mt-6 grid gap-3 sm:gap-4 md:grid-cols-3 sm:mt-14">
        <section className="flex flex-col rounded-xl border border-line-strong p-6 max-sm:p-4">
          <h2 className="flex min-h-7 max-sm:min-h-0 items-center font-display text-xl max-sm:text-lg font-semibold">Free</h2>
          <p className="mt-6 max-sm:mt-1.5 font-display text-5xl max-sm:text-[32px] max-sm:leading-tight font-semibold tracking-tight">$0</p>
          <p className="mt-2 max-sm:mt-0.5 text-sm max-sm:text-[13px] text-muted">1 application included</p>
          <Benefits
            items={["Unlimited searches and matches", "Import your pitch deck", "Try a tailored pitch or application"]}
          />
          <Link className="action w-full" href="/auto-apply">
            Start for free
          </Link>
        </section>
        {PACKS.map((pack) => (
          <section
            key={pack.id}
            className={`flex flex-col rounded-xl border p-6 max-sm:p-4 ${pack.id === "lifetime" ? "border-fg" : "border-line-strong"}`}
          >
            <div className="flex min-h-7 flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-xl max-sm:text-lg font-semibold">{pack.name}</h2>
              <span className="rounded-md bg-emerald-50 px-2 py-1 text-xs font-medium text-emerald-800">
                {pack.discount}% off
              </span>
            </div>
            <div className="mt-6 max-sm:mt-1.5 flex flex-wrap items-baseline gap-3 max-sm:gap-2">
              <span className="sr-only">Planned regular price</span>
              <s className="text-xl max-sm:text-base text-subtle decoration-[1.5px]">{pack.listPrice}</s>
              <span className="sr-only">Launch price</span>
              <span className="font-display text-5xl max-sm:text-[32px] max-sm:leading-tight font-semibold tracking-tight">{pack.price}</span>
            </div>
            <p className="mt-2 max-sm:mt-0.5 text-sm max-sm:text-[13px] text-muted">
              One payment · {pack.credits === null ? "No renewals" : `$${(pack.cents / pack.credits / 100).toFixed(2)} per program`}
            </p>
            <Benefits
              items={[
                pack.credits === null ? "Unlimited applications for life" : `Prepare ${pack.credits} new applications`,
                "Personalized agent prompts",
                "VC pitch email drafts",
              ]}
            />
            <CheckoutForm pack={pack} ready={checkoutReady(pack)} />
          </section>
        ))}
      </div>
      <p className="mt-5 text-center text-sm max-sm:text-xs text-muted">
        Launch pricing in USD. Crossed-out amounts are planned regular prices. No subscription.
        {" "}<Link className="underline" href="/terms">Terms</Link> · <Link className="underline" href="/refund">Refund policy</Link>
      </p>
      <section className="mt-14 grid gap-8 border-t border-line pt-9 max-sm:mt-8 max-sm:gap-5 max-sm:pt-6 md:grid-cols-3">
        {[
          [
            "When is a credit used?",
            "With a credit pack, you spend one credit when we save your first draft for a new program. Revisions are free and unused credits never expire.",
          ],
          [
            "Who submits the application?",
            "You review the answers and submit on the official site. You can also copy a prompt for your own browser agent.",
          ],
          ["What does Lifetime include?", "Pay $19 once to prepare unlimited applications and pitch emails for life. There’s no monthly limit, and you keep any credits you already bought."],
        ].map(([q, a]) => (
          <div key={q}>
            <h2 className="font-medium">{q}</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted">{a}</p>
          </div>
        ))}
      </section>
    </div>
  );
}

function Benefits({ items }: { items: string[] }) {
  return (
    <ul className="mt-7 mb-9 max-sm:mt-3 max-sm:mb-4 flex-1 space-y-3 max-sm:space-y-1 text-[15px] max-sm:text-sm text-muted">
      {items.map((item) => (
        <li key={item} className="flex gap-2.5">
          <svg viewBox="0 0 16 16" className="mt-1 max-sm:mt-0.5 size-4 shrink-0 text-grant" aria-hidden>
            <path d="M3 8.5 6.5 12 13 4.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
          {item}
        </li>
      ))}
    </ul>
  );
}
