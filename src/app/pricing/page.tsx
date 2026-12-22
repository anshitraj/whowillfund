import type { Metadata } from "next";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { BROWSER_AGENTS } from "@/lib/browser-agents";
import { BellIcon, BookIcon, MailIcon, PhoneIcon, WhatsAppIcon, XIcon } from "@/components/channel-icons";
import { FREE_MONTHLY, LIFETIME, MONTHLY, PACKS } from "@/lib/credit-packs";
import { PricingNotice } from "./notice";
import { PlanPictures, SoonTag } from "./pictures";
import { checkoutReady } from "@/lib/billing";
import { CheckoutForm } from "@/components/checkout-form";

export const metadata: Metadata = {
  title: "Pricing",
  description:
    `${FREE_MONTHLY} free applications every month. Pro is ${MONTHLY.price} for ${MONTHLY.monthly} applications a month. Lifetime is ${LIFETIME.price} once for ${LIFETIME.monthly} a month.`,
};

export default function PricingPage() {
  return (
    <div className="mx-auto max-w-[1120px] px-5 pt-8 pb-14 sm:pb-24 sm:pt-20">
      <header className="mx-auto max-w-3xl text-center">
        <h1 className="font-display text-[clamp(2.1rem,4.7vw,3.75rem)] max-sm:text-[27px] leading-[1.08] font-semibold tracking-[-.045em]">
          {FREE_MONTHLY} free applications every month.
        </h1>
        <p className="mx-auto mt-5 max-w-xl text-lg max-sm:mt-2.5 max-sm:text-[15px] text-balance text-muted">
          Find programs, draft your pitch and get weekly alerts. Upgrade for more applications and direct contacts.
        </p>
      </header>
      <Suspense fallback={null}>
        <PricingNotice />
      </Suspense>
      <div className="mt-6 grid gap-3 sm:gap-4 md:grid-cols-3 sm:mt-14">
        <section className="flex min-w-0 flex-col rounded-xl border border-line-strong p-4 lg:p-6">
          <h2 className="flex min-h-7 max-sm:min-h-0 items-center font-display text-xl max-sm:text-lg font-semibold">Free</h2>
          <p className="mt-6 max-sm:mt-1.5 font-display text-5xl md:max-lg:text-4xl max-sm:text-[32px] max-sm:leading-tight font-semibold tracking-tight">$0</p>
          <p className="mt-2 max-sm:mt-0.5 text-sm max-sm:text-[13px] text-muted">No credit card required.</p>
          <Benefits
            items={[
              <b key="limit" className="font-medium text-fg">{FREE_MONTHLY} applications a month</b>,
              "Unlimited searches and matches",
              "Import your pitch deck",
              "Unlimited revisions to saved drafts",
            ]}
          />
          <Link className="action w-full" href="/auto-apply">
            Start for free
          </Link>
        </section>
        {PACKS.map((pack) => (
          <section
            key={pack.id}
            id={`plan-${pack.id}`}
            className={`flex min-w-0 scroll-mt-20 flex-col rounded-xl border p-4 target:ring-2 target:ring-fg target:ring-offset-2 lg:p-6 ${pack.id === "lifetime" ? "border-fg" : "border-line-strong"}`}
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
              <span className="font-display text-5xl md:max-lg:text-4xl max-sm:text-[32px] max-sm:leading-tight font-semibold tracking-tight">{pack.price}</span>
              {pack.recurring && <span className="sm:-ml-1.5 text-muted md:max-lg:text-sm"><span className="md:max-lg:hidden">a month</span><span className="hidden md:max-lg:inline">/mo</span></span>}
            </div>
            <p className="mt-2 max-sm:mt-0.5 text-sm max-sm:text-[13px] text-muted">
              {pack.recurring ? "Renews monthly. Cancel anytime." : "One payment. No renewals."}
            </p>
            <Benefits
              items={[
                <b key="limit" className="font-medium text-fg">{pack.monthly} applications a month{pack.recurring ? "" : ", for life"}</b>,
                <span key="formats">
                  Personalised, handcrafted emails from YC and a16z founders <FounderMarks />
                </span>,
                <span key="agents">
                  Let your agent fill in applications with a ready-to-copy prompt.
                  <AgentMarks />
                </span>,
              ]}
              plan={pack.id}
            />
            <CheckoutForm pack={pack} ready={checkoutReady(pack)} />
          </section>
        ))}
      </div>
      <p className="mt-5 text-center text-sm max-sm:text-xs text-muted">
        Prices are listed in USD. Checkout shows your local total where supported, including INR in India. Crossed-out amounts are planned regular prices. An application is one new program. Revisions are free.
        {" "}Contact options depend on what each program publishes.
        {" "}<Link className="underline" href="/terms">Terms</Link> · <Link className="underline" href="/refund">Refund policy</Link>
      </p>
      <PlanPictures />
      <section className="mt-14 grid gap-8 border-t border-line pt-9 max-sm:mt-8 max-sm:gap-5 max-sm:pt-6 md:grid-cols-3">
        {[
          [
            "What counts as an application?",
            "The first draft we save for a new program or investor. Your limit covers any 30 days. Revisions don’t count, and unused applications don’t carry over.",
          ],
          [
            "Who submits the application?",
            "You review the answers and submit on the official site. You can also copy a prompt for your own browser agent.",
          ],
          [
            "Can I cancel or switch?",
            `Cancel Pro from your dashboard and keep it until the month ends. If you buy Lifetime for ${LIFETIME.price}, we stop your monthly renewal.`,
          ],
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

function FounderMarks() {
  const examples = ["Dropbox", "Paystack", "Lago", "Metorial", "Talkdesk"];
  const label = "Founder examples include " + examples.join(", ");
  return (
    <span className="inline-flex items-center -space-x-0.5 align-[-3px]" role="img" aria-label={label} title={label}>
      {examples.map((name) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img key={name} src={`/marks/${name === "Lago" ? "getlago" : name.toLowerCase()}.png`} alt="" width={16} height={16}
          className="size-4 rounded-full bg-white object-contain ring-1 ring-line" />
      ))}
      <span className="relative grid size-4 place-items-center rounded-full bg-fg text-xs leading-none text-bg ring-1 ring-white">+</span>
    </span>
  );
}

function AgentMarks() {
  return (
    <span className="mt-1.5 flex items-center gap-1.5">
      {BROWSER_AGENTS.map(([name, icon]) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img key={name} src={"/marks/" + icon} width={16} height={16} className="size-4 rounded-sm object-contain" alt={name} title={name} />
      ))}
    </span>
  );
}

function Benefits({ items, plan }: { items: ReactNode[]; plan?: "monthly" | "lifetime" }) {
  return (
    <ul className="mt-7 mb-9 max-sm:mt-3 max-sm:mb-4 flex-1 space-y-3 max-sm:space-y-1.5 text-[15px] max-sm:text-sm text-muted">
      {items.map((item, i) => (
        <li key={i} className="flex gap-2.5">
          <svg viewBox="0 0 16 16" className="mt-1 max-sm:mt-0.5 size-4 shrink-0 text-grant" aria-hidden>
            <path d="M3 8.5 6.5 12 13 4.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
          <span>{item}</span>
        </li>
      ))}
      {plan && (
        <>
          <li className="flex gap-2.5">
            <MailIcon className="mt-1 size-4 shrink-0 max-sm:mt-0.5" />
            <span>Unlock investor and program emails</span>
          </li>
          {plan === "lifetime" && (
            <li className="flex gap-2.5">
              <PhoneIcon className="mt-1 size-4 shrink-0 text-fg max-sm:mt-0.5" />
              <span>Office phone numbers, call bookings and <XIcon className="inline size-4 align-[-3px] text-fg" /> profiles</span>
            </li>
          )}
        </>
      )}
      <li className="flex gap-2.5">
        <BellIcon className="mt-1 size-4 shrink-0 text-fg max-sm:mt-0.5" />
        <span>{plan ? "Email alerts for new matches and deadlines" : "Weekly email alerts for matches and deadlines"}</span>
      </li>
      {!plan && (
        <li className="flex gap-2.5">
          <BookIcon className="mt-1 size-4 shrink-0 text-fg max-sm:mt-0.5" />
          <span>
            <Link href="/playbook" className="font-medium text-fg underline underline-offset-4">Free VC ebook</Link>: how founders got into YC and a16z
          </span>
        </li>
      )}
      {plan === "lifetime" && (
        <li className="flex gap-2.5">
          <WhatsAppIcon className="mt-1 size-4 shrink-0 max-sm:mt-0.5" />
          <span>WhatsApp alerts<SoonTag /></span>
        </li>
      )}
    </ul>
  );
}
