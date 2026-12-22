import { dodo, monthlySubscription, packReceipt, type LifetimeCheckout } from "@/lib/billing";
import { getSql } from "@/lib/db";
import { after } from "next/server";
import { analyticsId, posthogHost, projectToken } from "@/lib/posthog";
import { findPack, MONTHLY, type Plan } from "@/lib/credit-packs";
import { mailConfigured, sendEmail } from "@/lib/email/resend";
import { monthlyEmail, paymentEmail, subscriptionEmail } from "@/lib/email/templates";

function trackPurchase(visitor: string | undefined, pack: Plan | undefined) {
  if (!visitor || !pack) return;
  after(async () => {
    try {
      const res = await fetch(`${posthogHost}/i/v0/e/`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: AbortSignal.timeout(3000),
        body: JSON.stringify({
          api_key: projectToken, event: "purchase_completed", distinct_id: visitor,
          properties: { pack: pack.id, amount_usd: pack.cents / 100, $process_person_profile: false,
            $geoip_disable: true, billing_mode: process.env.DODO_PAYMENTS_ENVIRONMENT ?? "test_mode" },
        }),
      });
      if (!res.ok) console.warn("[analytics] Purchase event rejected", res.status);
    } catch { console.warn("[analytics] Purchase event delivery failed."); }
  });
}

export async function POST(request: Request) {
  const sql = getSql();
  if (!sql || !process.env.DODO_PAYMENTS_WEBHOOK_KEY || !process.env.DODO_PAYMENTS_API_KEY)
    return new Response("Payments unavailable", { status: 503 });
  let event;
  try {
    event = dodo().webhooks.unwrap(await request.text(), { headers: Object.fromEntries(request.headers) });
  } catch {
    return new Response("Invalid webhook", { status: 400 });
  }
  // The merchant also has other brands. Ignore their events before looking up orders.
  if (process.env.DODO_BRAND_ID && "brand_id" in event.data && event.data.brand_id !== process.env.DODO_BRAND_ID)
    return new Response(null, { status: 204 });
  const notify = process.env.DODO_PAYMENTS_ENVIRONMENT === "live_mode" && mailConfigured();
  if (event.type.startsWith("subscription.") && "subscription_id" in event.data && event.data.subscription_id) {
    try {
      // Read the current state instead of trusting the event, so late or repeated events are harmless.
      const sub = await dodo().subscriptions.retrieve(event.data.subscription_id);
      const plan = monthlySubscription(sub);
      if (plan) {
        const [row] = await sql`insert into subscriptions (subscription_id,user_email,customer_id,status,paid_until)
          values (${plan.id},${plan.email},${plan.customerId},${plan.status},${plan.paidUntil})
          on conflict (subscription_id) do update set status=excluded.status, paid_until=excluded.paid_until, updated_at=now()
          returning (xmax = 0) as created`;
        if (event.type === "subscription.active" && plan.status === "active") {
          if (row.created) trackPurchase(analyticsId(sub.metadata?.fundscout_visitor), MONTHLY);
          // The key makes repeats a no-op at the mail provider. A mail failure must not undo access.
          if (notify) await sendEmail(plan.email, monthlyEmail(sub), "subscription/" + plan.id)
            .catch(() => console.warn("[billing] Subscription confirmed but email delivery failed."));
        }
      } else {
        const proId = process.env.DODO_PRO_PRODUCT_ID;
        if (event.type === "subscription.active" && notify && proId && sub.status === "active" && sub.product_id === proId)
          await sendEmail(sub.customer.email, subscriptionEmail(), "subscription/" + sub.subscription_id);
      }
    } catch {
      return new Response(null, { status: 503 });
    }
    return new Response(null, { status: 204 });
  }
  if (event.type !== "payment.succeeded" && event.type !== "refund.succeeded" && event.type !== "dispute.lost")
    return new Response(null, { status: 204 });
  try {
    const payment = await dodo().payments.retrieve(event.data.payment_id);
    if (payment.subscription_id) {
      // A full refund or lost dispute ends the plan. Stop the renewal too, so nobody pays without access.
      if (event.type === "dispute.lost" || (event.type === "refund.succeeded" && !event.data.is_partial)) {
        const [plan] = await sql`select status from subscriptions where subscription_id=${payment.subscription_id}`;
        if (plan) {
          if (!["cancelled", "expired", "failed"].includes(plan.status))
            await dodo().subscriptions.update(payment.subscription_id, { status: "cancelled" });
          await sql`update subscriptions set refunded=true, updated_at=now() where subscription_id=${payment.subscription_id}`;
        }
      }
      return new Response(null, { status: 204 });
    }
    if (!payment.metadata?.fundscout_pack) return new Response(null, { status: 204 });
    const [checkout] = payment.currency !== "USD" && payment.checkout_session_id
      ? await sql`select session_id, user_email, product_id, usd_cents
          from lifetime_checkouts where session_id=${payment.checkout_session_id}` as LifetimeCheckout[]
      : [];
    const receipt = packReceipt(payment, checkout);
    if (!receipt) return new Response("Unexpected order", { status: 422 });
    const revoked =
      receipt.refunded ||
      event.type === "dispute.lost" ||
      (event.type === "refund.succeeded" && !event.data.is_partial);
    // Event retries and out-of-order delivery cannot restore revoked purchases.
    const changes = receipt.credits === null
      ? await sql`insert into lifetime_purchases (payment_id,user_email,refunded)
        values (${receipt.paymentId},${receipt.email},${revoked})
        on conflict (payment_id) do update set refunded=true
        where excluded.refunded and not lifetime_purchases.refunded returning payment_id`
      : await sql`insert into credit_purchases (payment_id,user_email,credits,refunded)
      values (${receipt.paymentId},${receipt.email},${receipt.credits},${revoked})
        on conflict (payment_id) do update set refunded=true
        where excluded.refunded and not credit_purchases.refunded returning payment_id`;
    if (changes.length && notify && event.type === "payment.succeeded" && !revoked) {
      // The purchase is already committed. A transient mail failure must never undo access.
      const deliver = () => sendEmail(receipt.email, paymentEmail(receipt.credits, payment.total_amount, payment.currency),
        "payment/" + receipt.paymentId);
      try {
        await deliver().catch(deliver);
      } catch {
        console.warn("[billing] Purchase confirmed but email delivery failed.");
      }
    }
    if (changes.length && event.type === "payment.succeeded" && !revoked)
      trackPurchase(analyticsId(payment.metadata.fundscout_visitor), findPack(payment.metadata.fundscout_pack));
    if (receipt.credits === null && !revoked) {
      // Lifetime replaces Monthly: stop future renewals. A failure here makes Dodo retry the event.
      const active = await sql`select subscription_id from subscriptions
        where user_email=${receipt.email} and not refunded and status in ('active','past_due','on_hold','paused')`;
      for (const { subscription_id } of active)
        await dodo().subscriptions.update(subscription_id, { cancel_at_next_billing_date: true });
    }
    return new Response(null, { status: 204 });
  } catch {
    return new Response("Could not confirm payment", { status: 503 });
  }
}
