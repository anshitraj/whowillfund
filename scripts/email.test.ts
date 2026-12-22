import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { CompactSign, exportJWK, generateKeyPair } from "jose";
import { POST } from "../src/app/api/webhooks/neon/route";
import { SITE } from "../src/lib/site";
import { codeEmail, paymentEmail, subscriptionEmail, welcomeEmail, monthlyEmail } from "../src/lib/email/templates";

test("messages read well without images or HTML and distinguish the products", () => {
  const code = codeEmail("001927", new Date("2030-01-01T14:18Z"), "sign-in");
  const credits = paymentEmail(15, 499);
  const lifetime = paymentEmail(null, 1900);
  assert.match(monthlyEmail({ currency: "INR", recurring_pre_tax_amount: 48130, tax_inclusive: true }).text, /₹481\.30 INR/);
  assert.match(paymentEmail(null, 183262, "INR").text, /₹1,832\.62 INR/);
  for (const mail of [welcomeEmail(), subscriptionEmail(), monthlyEmail(), credits, lifetime]) {
    assert.match(mail.html, /<h1/);
    assert.doesNotMatch(mail.html, /<script/);
    // Only our own images. The GitHub icon is decorative; the rest say what they show.
    const images = mail.html.match(/<img[^>]+>/g) ?? [];
    assert.equal(images.length, mail.subject.startsWith("Welcome") ? 5 : 2);
    for (const tag of images) {
      const { origin, pathname } = new URL(/src="([^"]+)"/.exec(tag)![1]);
      assert.equal(origin, new URL(SITE.url).origin);
      assert.ok(existsSync("public" + pathname), pathname);
      assert.match(tag, pathname === "/brand/email-github.png" ? /alt=""/ : /alt="[^"]{8,}"/);
    }
    assert.match(mail.text, /Built by Anshit Raj {2}https:\/\/github\.com\/anshitraj/);
    assert.match(mail.text, /\/contact/);
  }
  assert.match(code.text, /14:18 UTC/);
  const sample = codeEmail("001927", new Date("2030-01-01T14:18Z"), "sign-in", new Date("2030-01-01T14:08Z"));
  assert.match(sample.html, /Your sign-in code/);
  assert.match(sample.html, /expires in 10 minutes/);
  assert.match(sample.html, /bgcolor="#111111"/);
  assert.match(sample.html, /logo-square-light.png/);
  assert.match(sample.html, /Who Will Fund/);
  assert.doesNotMatch(sample.html, /venture-database|<script|Built by|github.com/i);
  assert.equal(sample.html.match(/001927/g)?.length, 1);
  assert.throws(() => codeEmail("12345a", new Date(), "sign-in"));
  assert.match(code.html, /001927/);
  assert.doesNotMatch(code.subject, /001927/);
  assert.match(credits.text, /15 credits[\s\S]+\$4\.99 USD/);
  assert.match(lifetime.text, /100 new programs a month, for life[\s\S]+\$19\.00 USD/);
  assert.match(monthlyEmail().text, /30 new programs a month[\s\S]+renews every month/);
  assert.match(subscriptionEmail().text, /subscription is active/);
  assert.match(welcomeEmail().text, /Find my matches/);
});

test("signed Neon deliveries send codes and verified welcomes only, with stable retry keys", async (t) => {
  const base = "https://auth.example.invalid/auth";
  const email = "founder@example.invalid";
  Object.assign(process.env, { NEON_AUTH_BASE_URL: base, RESEND_API_KEY: "fake", EMAIL_FROM: "Who Will Fund <hello@example.invalid>" });
  const { publicKey, privateKey } = await generateKeyPair("EdDSA");
  const jwk = { ...await exportJWK(publicKey), kid: "fixture", alg: "EdDSA", use: "sig" };
  const sent: { key: string | null; to: string[]; text: string; html: string }[] = [];
  let fail = false;
  t.mock.method(globalThis, "fetch", async (url: URL | string, init: RequestInit) => {
    if (String(url) === base + "/.well-known/jwks.json") return Response.json({ keys: [jwk] });
    assert.equal(String(url), "https://api.resend.com/emails");
    const key = new Headers(init.headers).get("Idempotency-Key");
    sent.push({ ...JSON.parse(String(init.body)), key });
    return fail ? new Response(null, { status: 503 }) : Response.json({ id: "test" });
  });
  const otp = { event_id: randomUUID(), event_type: "send.otp", user: { email },
    event_data: { otp_type: "sign-in", otp_code: "001927", expires_at: new Date(Date.now() + 240000).toISOString() } };
  const created = { event_id: randomUUID(), event_type: "user.created", user: { email, id: "abc", email_verified: true } };
  async function deliver(event: typeof otp | typeof created, timestamp = Date.now(), suffix = "") {
    const body = JSON.stringify(event);
    const payload = Buffer.from(timestamp + "." + Buffer.from(body).toString("base64url"));
    const [header, , signature] = (await new CompactSign(payload)
      .setProtectedHeader({ kid: jwk.kid, alg: "EdDSA" }).sign(privateKey)).split(".");
    return POST(new Request("https://example.invalid/api/webhooks/neon", {
      method: "POST", body: body + suffix, headers: {
        "neon-better-auth-signature": header + ".." + signature,
        "neon-better-auth-signature-kid": jwk.kid,
        "neon-better-auth-timestamp": String(timestamp),
        "neon-better-auth-event-id": event.event_id,
        "neon-better-auth-event-type": event.event_type,
      },
    }));
  }
  assert.equal((await deliver(otp, Date.now(), " ")).status, 401);
  assert.equal((await deliver(otp, Date.now() - 360000)).status, 401);
  assert.equal((await deliver({ ...otp, event_data: { ...otp.event_data, expires_at: new Date(0).toISOString() } })).status, 400);
  assert.equal((await deliver({ ...created, user: { ...created.user, email_verified: false } })).status, 204);
  assert.equal(sent.length, 0);
  fail = true;
  assert.equal((await deliver(otp)).status, 502);
  fail = false;
  assert.equal((await deliver(otp)).status, 204);
  assert.equal(sent[1].key, sent[0].key);
  assert.deepEqual(sent[1].to, [email]);
  assert.match(sent[1].text, /001927/);
  assert.match(sent[1].html, /Your sign-in code/);
  assert.doesNotMatch(sent[1].html, /venture-database/i);
  assert.equal((await deliver(created)).status, 204);
  assert.equal(sent[2].key, "welcome/abc");
  assert.match(sent[2].text, /Welcome/);
  delete process.env.RESEND_API_KEY;
  assert.equal((await deliver(otp)).status, 503);
});
