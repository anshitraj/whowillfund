import assert from "node:assert/strict";
import test from "node:test";
import { createCheckoutSession, dodo, monthlySubscription, packReceipt, productId } from "../src/lib/billing";
import { PACKS, RECEIPT_PRODUCTS, findPack } from "../src/lib/credit-packs";
import { applicationPrompt } from "../src/lib/application-prompt";
import { CompanySchema } from "../src/lib/auto-apply";

process.env.DODO_PAYMENTS_API_KEY = "test-only";
process.env.DODO_15_PRODUCT_ID = "fixture-15";
process.env.DODO_MONTHLY_PRODUCT_ID = "fixture-monthly";
process.env.DODO_40_PRODUCT_ID = "fixture-40";
process.env.DODO_LIFETIME_PRODUCT_ID = "fixture-lifetime";
process.env.DODO_BRAND_ID = "fundscout";
const email = "founder@example.com";

test("plan selection sends the exact product and rejects one billed the wrong way before checkout", async (t) => {
  assert.equal(findPack("pro"), undefined);
  assert.equal(findPack("starter"), undefined);
  assert.equal(findPack("growth"), undefined);
  assert.deepEqual(PACKS.map((p) => [p.id, p.monthly, p.cents, p.recurring]), [["monthly", 30, 499, true], ["lifetime", 100, 1900, false]]);
  let swapped = false;
  const client = dodo();
  t.mock.method(client.products, "retrieve", async (id: string) => ({
    brand_id: "fundscout",
    price: {
      ...((id === "fixture-monthly") !== swapped
        ? { type: "recurring_price", payment_frequency_interval: "Month", payment_frequency_count: 1 }
        : { type: "one_time_price" }),
      currency: "USD",
      price: id === "fixture-monthly" ? 499 : 1900,
    },
  }));
  const sessions = t.mock.method(client.checkoutSessions, "create", async () => ({
    session_id: "cs-test", checkout_url: "https://example.com/pay",
  }));
  for (const pack of PACKS) {
    await createCheckoutSession(email, null, "http://localhost:3000", pack, undefined, "US");
    const outsideIndia = sessions.mock.calls.at(-1)!.arguments[0] as { billing_address?: unknown; billing_currency?: string };
    assert.equal(outsideIndia.billing_currency, undefined);
    assert.equal(outsideIndia.billing_address, undefined);
    await createCheckoutSession(email, null, "http://localhost:3000", pack, undefined, "IN");
    const body = sessions.mock.calls.at(-1)!.arguments[0] as {
      product_cart: unknown; metadata: unknown; billing_currency?: string; billing_address?: { country: string };
      feature_flags: { allow_currency_selection: boolean; allow_customer_editing_country: boolean };
    };
    assert.equal(body.billing_currency, "INR");
    assert.deepEqual(body.billing_address, { country: "IN" });
    assert.equal(body.feature_flags.allow_currency_selection, true);
    assert.equal(body.feature_flags.allow_customer_editing_country, true);
    assert.deepEqual(body.product_cart, [{ product_id: productId(pack), quantity: 1 }]);
    assert.deepEqual(body.metadata, { app_user_email: email, fundscout_pack: pack.id });
  }
  swapped = true;
  for (const pack of PACKS) await assert.rejects(createCheckoutSession(email, null, "http://localhost:3000", pack));
  assert.equal(sessions.mock.callCount(), 4);
});

test("a subscription belongs to the account that paid for the Monthly product", () => {
  const sub = {
    subscription_id: "s1", product_id: "fixture-monthly", status: "active", next_billing_date: "2027-01-23T00:00:00Z",
    customer: { email: "Founder@example.com", customer_id: "c1", name: "Demo" }, metadata: { app_user_email: email },
  } as Parameters<typeof monthlySubscription>[0];
  assert.equal(monthlySubscription(sub)?.email, email);
  assert.equal(monthlySubscription({ ...sub, metadata: {} })?.email, email);
  assert.equal(monthlySubscription({ ...sub, product_id: "unrelated" }), null);
  assert.equal(monthlySubscription({ ...sub, metadata: { app_user_email: "different@example.com" } }), null);
});

test("only a successfully paid, matching pack for the account can create a receipt", () => {
  for (const pack of RECEIPT_PRODUCTS) {
    const order = {
      payment_id: "p1",
      customer: { email, customer_id: "test-customer", name: "Demo" },
      metadata: { app_user_email: email, fundscout_pack: pack.id },
      status: "succeeded",
      currency: "USD",
      total_amount: pack.cents,
      product_cart: [{ product_id: productId(pack)!, quantity: 1 }],
    } satisfies Parameters<typeof packReceipt>[0];
    assert.equal(packReceipt(order)?.credits, pack.credits);
    assert.equal(packReceipt({ ...order, tax: 49, total_amount: pack.cents + 49 })?.credits, pack.credits);
    assert.equal(packReceipt({ ...order, refund_status: "full" })?.refunded, true);
    assert.equal(packReceipt({ ...order, status: "failed" }), null);
    assert.equal(packReceipt({ ...order, total_amount: 1 }), null);
    const converted = { ...order, checkout_session_id: "cs-1", currency: "INR" as const, total_amount: 183262 };
    const checkout = { session_id: "cs-1", user_email: email, product_id: productId(pack)!, usd_cents: pack.cents };
    assert.equal(packReceipt(converted), null);
    assert.equal(Boolean(packReceipt(converted, checkout)), pack.id === "lifetime");
    assert.equal(packReceipt(converted, { ...checkout, session_id: "different" }), null);
    assert.equal(packReceipt(converted, { ...checkout, user_email: "other@example.com" }), null);
    assert.equal(packReceipt(converted, { ...checkout, product_id: "other" }), null);
    assert.equal(packReceipt(converted, { ...checkout, usd_cents: 5 }), null);
    assert.equal(packReceipt({ ...converted, total_amount: 0 }, checkout), null);
    assert.equal(packReceipt({ ...converted, discount_id: "unexpected" }, checkout), null);
    assert.equal(packReceipt({ ...order, subscription_id: "s1" }), null);
    assert.equal(
      packReceipt({ ...order, metadata: { ...order.metadata, app_user_email: "different@example.com" } }),
      null,
    );
    assert.equal(packReceipt({ ...order, product_cart: [{ product_id: "unrelated", quantity: 1 }] }), null);
  }
});
test("application prompt carries the selected program and reviewed facts, deferring submission", () => {
  const prompt = applicationPrompt(
    { name: "Demo", applyUrl: "https://example.com/apply", requirements: ["Demo video"] },
    CompanySchema.parse({ name: "Example", videoUrl: "https://drive.google.com/file/d/demo/view" }),
    { submission: "web-form", answers: [{ question: "Team", answer: "Two founders" }], email: null, missing: [] },
  );
  for (const expected of [
    "https://example.com/apply",
    "Two founders",
    "https://drive.google.com/file/d/demo/view",
    "Never click Submit",
    "for approval",
  ])
    assert.ok(prompt.includes(expected));
});
