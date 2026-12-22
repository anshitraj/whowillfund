import assert from "node:assert/strict";
import test from "node:test";
import { createCheckoutSession, dodo, packReceipt, productId } from "../src/lib/billing";
import { PACKS, RECEIPT_PRODUCTS, findPack } from "../src/lib/credit-packs";
import { applicationPrompt } from "../src/lib/application-prompt";
import { CompanySchema } from "../src/lib/auto-apply";

process.env.DODO_PAYMENTS_API_KEY = "test-only";
process.env.DODO_15_PRODUCT_ID = "fixture-15";
process.env.DODO_40_PRODUCT_ID = "fixture-40";
process.env.DODO_LIFETIME_PRODUCT_ID = "fixture-lifetime";
process.env.DODO_BRAND_ID = "fundscout";
const email = "founder@example.com";

test("pack selection sets the exact one-time product and rejects subscriptions before checkout", async (t) => {
  assert.equal(findPack("pro"), undefined);
  assert.equal(findPack("growth"), undefined);
  assert.equal(findPack(15), undefined);
  assert.deepEqual(
    PACKS.map((p) => [p.credits, p.cents]),
    [
      [15, 499],
      [null, 1900],
    ],
  );
  let subscription = false;
  const client = dodo();
  t.mock.method(client.products, "retrieve", async (id: string) => ({
    brand_id: "fundscout",
    price: {
      type: subscription ? "recurring_price" : "one_time_price",
      currency: "USD",
      price: id === "fixture-15" ? 499 : 1900,
    },
  }));
  const sessions = t.mock.method(client.checkoutSessions, "create", async () => ({
    checkout_url: "https://example.com/pay",
  }));
  for (const pack of PACKS) {
    await createCheckoutSession(email, null, "http://localhost:3000", pack);
    const body = sessions.mock.calls.at(-1)!.arguments[0] as { product_cart: unknown; metadata: unknown };
    assert.deepEqual(body.product_cart, [{ product_id: productId(pack), quantity: 1 }]);
    assert.deepEqual(body.metadata, { app_user_email: email, fundscout_pack: pack.id });
  }
  subscription = true;
  await assert.rejects(createCheckoutSession(email, null, "http://localhost:3000", PACKS[0]));
  assert.equal(sessions.mock.callCount(), 2);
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
