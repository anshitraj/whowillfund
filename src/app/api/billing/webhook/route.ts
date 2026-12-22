import { dodo, packReceipt } from "@/lib/billing";
import { getSql } from "@/lib/db";
import { after } from "next/server";
import { analyticsId, posthogHost, projectToken } from "@/lib/posthog";
import { findPack } from "@/lib/credit-packs";
import { mailConfigured, sendEmail } from "@/lib/email/resend";
import { paymentEmail, subscriptionEmail } from "@/lib/email/templates";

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
  const notify = process.env.DODO_PAYMENTS_ENVIRONMENT === "live_mode" && mailConfigured();
  if (event.type === "subscription.active") {
    // Legacy subscriptions are separate from the one-time Lifetime and credit products.
    const proId = process.env.DODO_PRO_PRODUCT_ID;
    if (notify && proId && event.data.product_id === proId) {
      try {
        const sub = await dodo().subscriptions.retrieve(event.data.subscription_id);
        if (sub.status === "active" && sub.product_id === proId)
          await sendEmail(sub.customer.email, subscriptionEmail(), "subscription/" + sub.subscription_id);
      } catch {
        return new Response(null, { status: 503 });
      }
    }
    return new Response(null, { status: 204 });
  }
  if (event.type !== "payment.succeeded" && event.type !== "refund.succeeded" && event.type !== "dispute.lost")
    return new Response(null, { status: 204 });
  try {
    const payment = await dodo().payments.retrieve(event.data.payment_id);
    if (!payment.metadata?.fundscout_pack) return new Response(null, { status: 204 });
    const receipt = packReceipt(payment);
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
      const deliver = () => sendEmail(receipt.email, paymentEmail(receipt.credits, payment.total_amount),
        "payment/" + receipt.paymentId);
      try {
        await deliver().catch(deliver);
      } catch {
        console.warn("[billing] Purchase confirmed but email delivery failed.");
      }
    }
    const visitor = analyticsId(payment.metadata.fundscout_visitor);
    const pack = findPack(payment.metadata.fundscout_pack);
    if (changes.length && visitor && pack && event.type === "payment.succeeded" && !revoked) {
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
    return new Response(null, { status: 204 });
  } catch {
    return new Response("Could not confirm payment", { status: 503 });
  }
}
