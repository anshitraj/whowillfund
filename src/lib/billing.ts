import DodoPayments from "dodopayments";
import { analyticsId } from "./posthog";

import { MONTHLY, PACKS, RECEIPT_PRODUCTS, type Plan, type ReceiptProduct } from "./credit-packs";
import { getSql } from "./db";
import type { Payment } from "dodopayments/resources/payments";
import type { Product } from "dodopayments/resources/products";
import type { Subscription } from "dodopayments/resources/subscriptions";

// The retired Pro subscription. Its subscribers keep their access and billing portal.
export const billingConfigured = () => Boolean(process.env.DODO_PAYMENTS_API_KEY && process.env.DODO_PRO_PRODUCT_ID);

let client: DodoPayments | null = null;
export function dodo() {
  client ??= new DodoPayments({
    bearerToken: process.env.DODO_PAYMENTS_API_KEY,
    environment: process.env.DODO_PAYMENTS_ENVIRONMENT === "live_mode" ? "live_mode" : "test_mode",
    timeout: 10_000,
    maxRetries: 1,
  });
  return client;
}

const planCache = new Map<string, { pro: boolean; customerId?: string; until: number }>();

/** Plan for an email: Pro when any of its Dodo customers has an active subscription (cached 60s). */
export async function getPlan(email: string): Promise<{ pro: boolean; customerId?: string }> {
  const allow = (process.env.PRO_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  if (allow.includes(email.toLowerCase())) return { pro: true };
  if (!billingConfigured()) return { pro: false };

  const hit = planCache.get(email);
  if (hit && hit.until > Date.now()) return { pro: hit.pro, customerId: hit.customerId };

  let pro = false;
  let customerId: string | undefined;
  try {
    const customers = await dodo().customers.list({ email, page_size: 10 });
    for (const c of customers.items) {
      customerId ??= c.customer_id;
      const subs = await dodo().subscriptions.list({ customer_id: c.customer_id, status: "active", page_size: 10 });
      const active = subs.items.some((s) => s.product_id === process.env.DODO_PRO_PRODUCT_ID);
      if (active) {
        pro = true;
        customerId = c.customer_id;
        break;
      }
    }
  } catch (err) {
    console.error("[billing] Dodo plan lookup failed", err);
  }
  planCache.set(email, { pro, customerId, until: Date.now() + 60_000 });
  return { pro, customerId };
}

export function productId(pack: Plan | ReceiptProduct) {
  return process.env[pack.productKey]?.trim();
}

export function checkoutReady(pack: Plan) {
  return Boolean(
    process.env.DODO_PAYMENTS_API_KEY &&
    process.env.DODO_PAYMENTS_WEBHOOK_KEY &&
    process.env.DATABASE_URL &&
    productId(pack) &&
    ![...PACKS, ...RECEIPT_PRODUCTS].some((p) => p.id !== pack.id && productId(p) === productId(pack)),
  );
}

export function matchesProduct(pack: Plan, { price, brand_id }: Product, brand = process.env.DODO_BRAND_ID) {
  return (!brand || brand_id === brand) &&
    (pack.recurring
      ? price.type === "recurring_price" && price.payment_frequency_interval === "Month" && price.payment_frequency_count === 1
      : price.type === "one_time_price" && !price.pay_what_you_want) &&
    price.type !== "usage_based_price" && price.price === pack.cents && price.currency === "USD" && !price.discount_bps && !price.discount && !price.purchasing_power_parity;
}

export async function createCheckoutSession(
  email: string,
  name: string | null | undefined,
  origin: string,
  pack: Plan,
  visitor?: string,
  country?: string,
) {
  const product_id = productId(pack);
  if (!product_id) throw new Error("Missing pack product");
  if (!matchesProduct(pack, await dodo().products.retrieve(product_id)))
    throw new Error("Unexpected product brand or price");
  const session = await dodo().checkoutSessions.create({
    product_cart: [{ product_id, quantity: 1 }],
    customer: { email, name: name ?? undefined },
    // Set both fields for India. The hosted one-time checkout can otherwise
    // start in USD even when its India price preview reports INR.
    ...(country === "IN" ? { billing_address: { country: "IN" }, billing_currency: "INR" } as const : {}),
    feature_flags: {
      allow_customer_editing_email: false, allow_discount_code: false,
      allow_currency_selection: true, allow_customer_editing_country: true,
    },
    return_url: `${origin}/dashboard?checkout=return`,
    metadata: { app_user_email: email.toLowerCase(), fundscout_pack: pack.id,
      ...(analyticsId(visitor) ? { fundscout_visitor: visitor! } : {}) },
  });
  if (!session.checkout_url || !session.session_id) throw new Error("Incomplete checkout session");
  return { url: session.checkout_url, id: session.session_id, productId: product_id };
}

type Receipt = Pick<
  Payment,
  | "payment_id"
  | "metadata"
  | "status"
  | "currency"
  | "total_amount"
  | "tax"
  | "product_cart"
  | "customer"
  | "refund_status"
  | "subscription_id"
  | "checkout_session_id"
  | "discount_id"
  | "discounts"
>;

export type LifetimeCheckout = {
  session_id: string;
  user_email: string;
  product_id: string;
  usd_cents: number;
};

export function packReceipt(payment: Receipt, checkout?: LifetimeCheckout) {
  const pack = RECEIPT_PRODUCTS.find((p) => p.id === payment.metadata?.fundscout_pack);
  const owner = payment.metadata?.app_user_email;
  const email = typeof owner === "string" ? owner.trim().toLowerCase() : "";
  const item = payment.product_cart?.[0];
  if (
    !pack ||
    !email ||
    !payment.payment_id ||
    payment.customer?.email?.toLowerCase() !== email ||
    payment.status !== "succeeded" ||
    payment.subscription_id ||
    !Number.isSafeInteger(payment.total_amount) || payment.total_amount <= 0 ||
    payment.discount_id || payment.discounts?.length ||
    payment.product_cart?.length !== 1 ||
    !item ||
    item.quantity !== 1 ||
    !productId(pack) ||
    item.product_id !== productId(pack)
  )
    return null;
  if (payment.currency === "USD") {
    // Includes checkouts created before local currencies were enabled.
    if (payment.total_amount !== pack.cents && payment.total_amount - (payment.tax ?? 0) !== pack.cents) return null;
  } else {
    // Dodo sets the exchange rate and local tax. Match the retrieved payment to
    // the exact server-created session for the verified fixed-price product.
    if (pack.id !== "lifetime" || !payment.currency || !payment.checkout_session_id ||
        checkout?.session_id !== payment.checkout_session_id || checkout.user_email !== email ||
        checkout.product_id !== item.product_id || checkout.usd_cents !== pack.cents) return null;
  }
  return { paymentId: payment.payment_id, email, credits: pack.credits, refunded: payment.refund_status === "full" };
}

/** The account and paid period behind a Monthly subscription, or null if it is some other product. */
export function monthlySubscription(sub: Pick<Subscription,
  "subscription_id" | "product_id" | "customer" | "metadata" | "status" | "next_billing_date">) {
  const email = sub.customer?.email?.trim().toLowerCase();
  const owner = sub.metadata?.app_user_email;
  if (!email || !productId(MONTHLY) || sub.product_id !== productId(MONTHLY) || (owner && owner !== email)) return null;
  return { id: sub.subscription_id, email, customerId: sub.customer.customer_id, status: sub.status, paidUntil: sub.next_billing_date };
}

export async function createPortalSession(email: string) {
  const sql = getSql();
  const [monthly] = sql
    ? await sql`select customer_id from subscriptions where user_email=${email.trim().toLowerCase()} order by updated_at desc limit 1`
    : [];
  const customerId = (monthly?.customer_id as string | undefined) ?? (await getPlan(email)).customerId;
  if (!customerId) return null;
  const portal = await dodo().customers.customerPortal.create(customerId);
  return portal.link;
}
