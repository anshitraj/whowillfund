import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import test from "node:test";
import { Webhook } from "standardwebhooks";
import { FREE_MONTHLY, LIFETIME, MONTHLY } from "../src/lib/credit-packs";
import { dodo, productId } from "../src/lib/billing";
import { getSql } from "../src/lib/db";
import { getApplicationAccess, getSavedApplication } from "../src/lib/application-access";
import { CompanySchema } from "../src/lib/auto-apply";
import { localPostgres } from "./test-postgres";

const site = "http://localhost:3000";
const email = "owner@example.invalid";
let account = email;
require.cache[require.resolve("../src/auth")] = {
  exports: { auth: async () => account ? { user: { email: account } } : null }, loaded: true,
} as NodeJS.Module;

test("support, draft edits, checkout and signed payment events on an isolated database", async (t) => {
  t.after(await localPostgres());
  const sql = getSql()!;
  Object.assign(process.env, {
    DODO_PAYMENTS_API_KEY: "test-only", DODO_PAYMENTS_ENVIRONMENT: "test_mode",
    DODO_PAYMENTS_WEBHOOK_KEY: "whsec_" + randomBytes(32).toString("base64"),
    DODO_BRAND_ID: "test", DODO_MONTHLY_PRODUCT_ID: "monthly-id", DODO_LIFETIME_PRODUCT_ID: "lifetime-id",
  });
  delete process.env.PRO_EMAILS;
  delete process.env.DODO_PRO_PRODUCT_ID;
  delete process.env.DODO_40_PRODUCT_ID;
  delete process.env.DODO_15_PRODUCT_ID;
  await t.test("refund requests return a reference only after saving, without changing access", async () => {
    const { POST } = await import("../src/app/api/support/route");
    const submit = (topic: string) => POST(new Request(site + "/api/support", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ email, topic, message: "Please check my order" }),
    }));
    assert.equal((await submit("unknown")).status, 400);
    const response = await submit("refund");
    assert.equal(response.status, 201);
    const { id } = await response.json();
    const rows = await sql`select email, topic from support_requests where id=${id} and resolved_at is null`;
    assert.deepEqual(rows, [{ email, topic: "refund" }]);
  });

  await t.test("company profile is editable only by the signed-in account, with no PDF retained", async () => {
    const { PUT } = await import("../src/app/api/company/route");
    const { getCompanyProfile } = await import("../src/lib/company-profile");
    const save = (name: string, website = "https://www.example.org/about") => PUT(new Request(site + "/api/company", {
      method: "PUT", headers: { "content-type": "application/json" },
      body: JSON.stringify({ name, website, oneLiner: "Team scheduling", founderName: "Ada", team: "Jane, CTO",
        user_email: "other@example.invalid", pdf: "ignored" }),
    }));
    account = "";
    assert.equal((await save("Team")).status, 401);
    account = email;
    assert.equal((await save("Team", "invalid")).status, 400);
    assert.equal((await save("Team")).status, 200);
    const read = await getCompanyProfile(email.toUpperCase());
    assert.equal(read?.team, "Jane, CTO");
    assert.equal(read?.website, "https://example.org");
    assert.equal(await getCompanyProfile("other@example.invalid"), null);
    const [record] = await sql`select profile from companies where user_email=${email}`;
    assert.ok(!("pdf" in record.profile));
    assert.equal((await save("Team Two")).status, 200);
    assert.equal((await getCompanyProfile(email))?.name, "Team Two");
  });

  await t.test("only the draft owner can edit, reopen and keep the free draft under a new slug", async () => {
    const { PATCH } = await import("../src/app/api/auto-apply/route");
    const profile = CompanySchema.parse({ name: "Example" });
    const draft = { submission: "web-form", missing: [], email: null,
      answers: ["Name", "Product", "Team"].map(question => ({ question, answer: "Example" })) };
    await sql`insert into applications (user_email, program_slug, profile, answers, billing_source)
      values (${email},'biotechnology-ignition-grant-scheme',${JSON.stringify(profile)},${JSON.stringify(draft)},'free')`;
    const slug = "birac-big-biotechnology-ignition-grant";
    const edits = { prompt: "Reviewed", subject: "Re: Hi", body: "New progress", format: 7, extra: { original: "Hi", update: "New progress" } };
    const save = () => PATCH(new Request(site + "/api/auto-apply", {
      method: "PATCH", body: JSON.stringify({ slug, edits }),
    }));
    account = "";
    assert.equal((await save()).status, 401);
    account = "another@example.invalid";
    assert.equal((await save()).status, 404);
    account = email;
    assert.equal((await save()).status, 200);
    assert.deepEqual((await getSavedApplication(email, slug))?.draft.edits, edits);
    assert.equal((await getApplicationAccess(email, slug)).free, true);
  });

  const { POST: checkout } = await import("../src/app/api/billing/checkout/route");
  await t.test("signed-out checkout returns founders to the selected plan after sign-in", async () => {
    account = "";
    try {
      for (const plan of [MONTHLY, LIFETIME]) {
        const response = await checkout(new Request(site + "/api/billing/checkout", {
          method: "POST", body: new URLSearchParams({ pack: plan.id }),
        }));
        assert.equal(response.status, 303);
        const location = new URL(response.headers.get("location")!);
        assert.equal(location.pathname, "/login");
        assert.equal(location.searchParams.get("next"), "/pricing#plan-" + plan.id);
      }
    } finally {
      account = email;
    }
  });

  const { POST: webhook } = await import("../src/app/api/billing/webhook/route");
  const signer = new Webhook(process.env.DODO_PAYMENTS_WEBHOOK_KEY!);
  const send = async (type: string, data: object) => {
    const body = JSON.stringify({ type, data });
    const id = randomUUID();
    const now = new Date();
    return (await webhook(new Request(site + "/api/billing/webhook", {
      method: "POST", body, headers: {
        "webhook-id": id, "webhook-timestamp": String(Math.floor(now.getTime() / 1000)),
        "webhook-signature": signer.sign(id, now, body),
      },
    }))).status;
  };

  await t.test("Monthly follows Dodo's current state, renews, and a refund ends it for good", async (sub) => {
    const client = dodo();
    const mails: { to: string[]; text: string }[] = [];
    sub.mock.method(globalThis, "fetch", async (url: string, options: RequestInit) => {
      assert.equal(url, "https://api.resend.com/emails");
      mails.push(JSON.parse(String(options.body)));
      return Response.json({ id: "fixture" });
    });
    Object.assign(process.env, { DODO_PAYMENTS_ENVIRONMENT: "live_mode", RESEND_API_KEY: "fixture", EMAIL_FROM: "test@example.invalid" });
    const plan = { subscription_id: "sub-1", product_id: "monthly-id", status: "active", metadata: { app_user_email: email },
      customer: { email, customer_id: "c1" }, next_billing_date: new Date(Date.now() + 30 * 86_400_000).toISOString() };
    sub.mock.method(client.subscriptions, "retrieve", async () => plan);
    const update = sub.mock.method(client.subscriptions, "update", async () => plan);
    sub.mock.method(client.payments, "retrieve", async () => ({ payment_id: "p-sub", subscription_id: "sub-1", metadata: {} }));
    sub.mock.method(client.products, "retrieve", async () => ({ brand_id: "test", price: { type: "recurring_price", price: 499,
      currency: "USD", payment_frequency_interval: "Month", payment_frequency_count: 1 } }));
    sub.mock.method(client.checkoutSessions, "create", async () => ({ session_id: "cs-" + plan.subscription_id, checkout_url: "https://checkout.example.invalid/pay" }));
    const buy = () => checkout(new Request(site + "/api/billing/checkout", { method: "POST", body: new URLSearchParams({ pack: "monthly" }) }));
    assert.equal((await buy()).headers.get("location"), "https://checkout.example.invalid/pay");
    assert.equal((await getApplicationAccess(email)).monthly, false);
    assert.equal(await send("subscription.active", { subscription_id: "sub-1" }), 204);
    assert.equal(await send("payment.succeeded", { payment_id: "p-sub" }), 204);
    const access = await getApplicationAccess(email);
    assert.ok(access.monthly && access.allowed);
    assert.equal(access.limit, MONTHLY.monthly);
    assert.deepEqual(mails[0].to, [email]);
    assert.match(mails[0].text, /30 new programs a month[\s\S]+\$4\.99/);
    assert.equal((await buy()).headers.get("location"), site + "/dashboard");
    plan.status = "on_hold";
    // A late "active" event must not restore a plan whose payment has since failed.
    assert.equal(await send("subscription.active", { subscription_id: "sub-1" }), 204);
    assert.equal((await getApplicationAccess(email)).monthly, false);
    plan.status = "active";
    assert.equal(await send("subscription.renewed", { subscription_id: "sub-1" }), 204);
    assert.equal((await getApplicationAccess(email)).monthly, true);
    assert.equal(await send("refund.succeeded", { payment_id: "p-sub", is_partial: true }), 204);
    assert.equal((await getApplicationAccess(email)).monthly, true);
    assert.equal(await send("refund.succeeded", { payment_id: "p-sub", is_partial: false }), 204);
    assert.deepEqual(update.mock.calls[0].arguments, ["sub-1", { status: "cancelled" }]);
    assert.equal(await send("subscription.updated", { subscription_id: "sub-1" }), 204);
    assert.equal((await getApplicationAccess(email)).monthly, false);
  });

  for (const currency of ["USD", "INR"]) {
    const pack = LIFETIME;
    await t.test(pack.name + " in " + currency + " requires confirmation and stays revoked after delayed payment retries", async (sub) => {
      const client = dodo();
      const notifications: { to: string[]; text: string }[] = [];
      // Dodo is mocked and all outbound HTTP is intercepted in this isolated process.
      sub.mock.method(globalThis, "fetch", async (url: string, options: RequestInit) => {
        assert.equal(url, "https://api.resend.com/emails");
        notifications.push(JSON.parse(String(options.body)));
        return Response.json({ id: "fixture" });
      });
      Object.assign(process.env, {
        DODO_PAYMENTS_ENVIRONMENT: "live_mode", RESEND_API_KEY: "fixture", EMAIL_FROM: "test@example.invalid",
      });
      sub.mock.method(client.products, "retrieve", async () => ({
        brand_id: "test", price: { type: "one_time_price", price: pack.cents, currency: "USD" },
      }));
      const order = { payment_id: randomUUID(), customer: { email }, total_amount: currency === "INR" ? 183262 : pack.cents,
        status: "succeeded", currency, checkout_session_id: "cs-" + currency, metadata: { app_user_email: email, fundscout_pack: pack.id },
        product_cart: [{ product_id: productId(pack), quantity: 1 }] };
      sub.mock.method(client.checkoutSessions, "create", async () => ({ session_id: order.checkout_session_id, checkout_url: "https://checkout.example.invalid/pay" }));
      sub.mock.method(client.payments, "retrieve", async () => order);
      const start = () => checkout(new Request(site + "/api/billing/checkout", {
        method: "POST", body: new URLSearchParams({ pack: pack.id }),
      }));
      const renewals = sub.mock.method(client.subscriptions, "update", async () => ({}));
      await sql`insert into subscriptions(subscription_id,user_email,customer_id,status,paid_until)
        values ('sub-2',${email},'c1','on_hold',now()) on conflict (subscription_id) do nothing`;
      assert.equal((await start()).headers.get("location"), "https://checkout.example.invalid/pay");
      const beforePayment = await getApplicationAccess(email);
      assert.ok(beforePayment.free && !beforePayment.lifetime);
      assert.equal(beforePayment.freeRemaining, FREE_MONTHLY - 1);
      async function deliver(type: string) {
        const body = JSON.stringify({ type, data: { payment_id: order.payment_id, is_partial: false } });
        const id = randomUUID();
        const now = new Date();
        const response = await webhook(new Request(site + "/api/billing/webhook", {
          method: "POST", body, headers: {
            "webhook-id": id, "webhook-timestamp": String(Math.floor(now.getTime() / 1000)),
            "webhook-signature": signer.sign(id, now, body),
          },
        }));
        assert.equal(response.status, 204);
      }
      await deliver("payment.succeeded");
      await deliver("payment.succeeded");
      assert.deepEqual(renewals.mock.calls[0].arguments, ["sub-2", { cancel_at_next_billing_date: true }]);
      const access = await getApplicationAccess(email);
      assert.equal(access.lifetime, true);
      assert.equal(access.limit, LIFETIME.monthly);
      assert.equal(access.allowed, true);
      if (access.lifetime) assert.equal((await start()).headers.get("location"), site + "/dashboard");
      await deliver("refund.succeeded");
      await deliver("payment.succeeded");
      assert.equal(notifications.length, 1);
      assert.deepEqual(notifications[0].to, [email]);
      assert.ok(notifications[0].text.includes(currency === "INR" ? "₹1,832.62 INR" : pack.price));
      const refunded = await getApplicationAccess(email);
      assert.ok(!refunded.lifetime && refunded.free);
      assert.equal(refunded.freeRemaining, beforePayment.freeRemaining);
    });
  }
});
