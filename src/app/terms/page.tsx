import Link from "next/link";
import { FREE_MONTHLY, LIFETIME, MONTHLY } from "@/lib/credit-packs";
import { SITE } from "@/lib/site";

export const metadata = { title: "Terms of service" };

export default function TermsPage() {
  return (
    <article className="mx-auto max-w-2xl px-5 pt-12 pb-24 text-[15px] leading-relaxed text-muted [&_a]:underline [&_h2]:mt-8 [&_h2]:mb-2 [&_h2]:text-lg [&_h2]:font-medium [&_h2]:text-fg">
      <h1 className="font-display text-[32px] font-medium tracking-tight text-fg">Terms of service</h1>
      <p className="mt-2 text-sm text-subtle">Last updated December 21, 2026</p>
      <h2>Using {SITE.name}</h2>
      <p>
        These terms apply when you create an account or buy a plan. You can search and visit official
        program pages for free. We help you find opportunities and prepare drafts. You decide what to send,
        where to apply and when to submit. We never submit an application or take a share of your funding.
      </p>
      <h2>Check the details before applying</h2>
      <p>
        Program requirements, amounts and deadlines change. Matching and AI suggestions can be incomplete or
        incorrect. Check eligibility, deadlines and questions on the official website. Review every answer,
        contact and attachment before sharing. Program operators make funding decisions independently.
        A match or payment does not guarantee eligibility, an introduction or funding.
      </p>
      <h2>Accounts and materials</h2>
      <p>
        Keep your sign-in methods private and only share information you have permission to use.
        You keep your rights to your materials and allow us to process them to provide the service.
        Our <Link href="/privacy">privacy policy</Link> explains storage, AI processing and deletion requests.
        External sites and agents have their own terms. Do not impersonate others, send spam, interfere with
        the service or bypass usage limits. We may restrict accounts that misuse the service.
      </p>
      <h2>Monthly and Lifetime plans</h2>
      <p>
        Free includes {FREE_MONTHLY} new program drafts in any 30 days. Monthly includes {MONTHLY.monthly} new programs in any 30 days and renews
        every month until you cancel. Lifetime is one payment and includes {LIFETIME.monthly} new programs in any 30 days
        for one account, for the operating life of {SITE.name}. Revisions of a saved draft don’t count, and unused
        applications don’t carry over. Credits bought earlier don’t expire. Short-term rate limits apply to all plans.
        You can opt into weekly email alerts on Free. Paid plans include twice-weekly alerts. You can turn alerts off at any time. We don’t promise that WhatsApp alerts
        will launch by a set date, so don’t buy a plan only for them.
      </p>
      <h2>Payments and support</h2>
      <p>
        The <Link href="/pricing">pricing page</Link> lists prices in USD and shows which plan renews.
        Review the final total at checkout. Access starts when Dodo Payments confirms your payment.
        See our <Link href="/refund">refund and cancellation policy</Link> or{" "}
        <Link href="/contact">contact support</Link> with any questions.
      </p>
    </article>
  );
}
