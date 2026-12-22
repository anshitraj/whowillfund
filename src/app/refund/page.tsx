import Link from "next/link";
import { SITE } from "@/lib/site";

export const metadata = { title: "Refund and cancellation policy" };

export default function RefundPage() {
  return (
    <article className="mx-auto max-w-2xl px-5 pt-12 pb-24 text-[15px] leading-relaxed text-muted [&_h2]:mt-8 [&_h2]:mb-2 [&_h2]:text-lg [&_h2]:font-medium [&_h2]:text-fg">
      <h1 className="font-display text-[32px] font-medium tracking-tight text-fg">Refunds and cancellations</h1>
      <p className="mt-2 text-sm text-subtle">Last updated December 23, 2026</p>
      <h2>Request a refund</h2>
      <p>
        Use the email address from your {SITE.name} purchase. Include your receipt reference,
        the plan, the purchase date and a short explanation. Leave out card numbers and passwords.
        We review requests individually, including duplicate charges, missing access and technical
        problems that prevented you from using a purchase.
      </p>
      <Link href="/contact?topic=refund" className="action action-dark mt-5">Request a refund</Link>
      <h2>How we review your request</h2>
      <p>
        We check the transaction and how much of the plan you used, then reply by email. We may ask for information to
        confirm account ownership. Funding decisions are outside our control. A rejected funding application
        alone does not guarantee a refund. This policy does not limit rights you have under applicable law.
      </p>
      <h2>After approval</h2>
      <p>
        We process approved refunds through Dodo Payments. A full refund ends the plan it paid for and stops
        any renewal. We review partial adjustments individually. A draft that fails before saving doesn’t count toward
        your limit. <Link className="underline" href="/contact?topic=billing">Tell us</Link> if your count looks wrong.
      </p>
      <h2>Cancel a subscription</h2>
      <p>
        Pro renews monthly until you cancel. Open Manage billing on your{" "}
        <Link className="underline" href="/dashboard">dashboard</Link> or contact us using the form above.
        You keep access until the end of the month you paid for. Lifetime is one payment and never renews.
        Cancelling future renewals and requesting a refund are separate actions.
      </p>
    </article>
  );
}
