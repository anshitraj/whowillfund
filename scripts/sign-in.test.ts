import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
// Next.js loads this itself outside tests. It must come before next/server.
import "next/dist/server/node-environment-baseline";
import { exportJWK, generateKeyPair, SignJWT } from "jose";
import nextServer, { NextRequest, type NextResponse } from "next/server";
import { getSql } from "../src/lib/db";
import { safeNext } from "../src/lib/safe-next";
import { localPostgres } from "./test-postgres";

const site = "https://whowillfund.me";
const clientId = "test-client.apps.googleusercontent.com";
let jar: Record<string, string> = {};
require.cache[require.resolve("next/headers")] = {
  exports: { cookies: async () => ({
    get: (name: string) => jar[name] === undefined ? undefined : { name, value: jar[name] },
    set: (name: string, value: string) => { if (value) jar[name] = value; else delete jar[name]; },
  }) }, loaded: true,
} as NodeJS.Module;
const later: Promise<unknown>[] = [];
Object.defineProperty(nextServer, "after", { value: (task: () => Promise<unknown>) => { later.push(task()); } });

test("sign-in only ever returns to this site", () => {
  for (const bad of [undefined, "", "https://evil.example", "//evil.example", "/\\evil.example", "/\t/evil.example", "javascript:alert(1)"])
    assert.equal(new URL(safeNext(bad), site).origin, site, String(bad));
  assert.equal(safeNext("https://evil.example"), "/dashboard");
  assert.equal(safeNext("/pricing?a=1#plan-monthly"), "/pricing?a=1#plan-monthly");
});

test("sign-in with Google and email codes on an isolated database", async (t) => {
  t.after(await localPostgres());
  const sql = getSql()!;
  Object.assign(process.env, { GOOGLE_CLIENT_ID: clientId, GOOGLE_CLIENT_SECRET: "test-only", RESEND_API_KEY: "fake", EMAIL_FROM: "Who Will Fund <hello@example.invalid>" });
  const start = (await import("../src/app/api/auth/google/route")).GET;
  const callback = (await import("../src/app/api/auth/callback/google/route")).GET;
  const emailPost = (await import("../src/app/api/auth/email/route")).POST;
  const { auth, signOut } = await import("../src/auth");

  const google = await generateKeyPair("RS256");
  const stranger = await generateKeyPair("RS256");
  const jwk = { ...await exportJWK(google.publicKey), kid: "k1", alg: "RS256", use: "sig" };
  const person = { sub: "g-1", email: "Founder@Example.invalid", email_verified: true as boolean, name: "Ada", picture: "https://lh3.example.invalid/a.png" };
  let idToken = "";
  let exchanged: URLSearchParams | null = null;
  const mails: { key: string; to: string; text: string }[] = [];
  let mailDown = false;
  t.mock.method(console, "error", () => {});
  t.mock.method(globalThis, "fetch", async (url: URL | string, init?: RequestInit) => {
    const href = String(url);
    if (href === "https://www.googleapis.com/oauth2/v3/certs") return Response.json({ keys: [jwk] });
    if (href === "https://api.resend.com/emails") {
      const { to, text } = JSON.parse(String(init!.body));
      mails.push({ key: new Headers(init!.headers).get("Idempotency-Key")!.split("/")[0], to: to[0], text });
      return mailDown ? new Response(null, { status: 503 }) : Response.json({ id: "x" });
    }
    assert.equal(href, "https://oauth2.googleapis.com/token");
    exchanged = init!.body as URLSearchParams;
    return idToken ? Response.json({ id_token: idToken }) : Response.json({ error: "invalid_client" }, { status: 401 });
  });

  const cookiesOf = (response: NextResponse) => Object.fromEntries(response.cookies.getAll().map((c) => [c.name, c.value]));
  const flowOf = (set: Record<string, string>) => Object.keys(set).find((name) => name.endsWith("wwf-google"))!;
  async function begin(next = "/pricing#plan-monthly") {
    const response = await start(new NextRequest(`${site}/api/auth/google?next=${encodeURIComponent(next)}`));
    const google = new URL(response.headers.get("location")!);
    const set = cookiesOf(response);
    return { google, cookie: `${flowOf(set)}=${encodeURIComponent(set[flowOf(set)])}`, flow: JSON.parse(set[flowOf(set)]) };
  }
  const sign = (nonce: string, change: Record<string, unknown> = {}, { key = google.privateKey, audience = clientId, issuer = "https://accounts.google.com", expires = "1h" } = {}) =>
    new SignJWT({ ...person, nonce, ...change }).setProtectedHeader({ alg: "RS256", kid: "k1" })
      .setIssuedAt().setIssuer(issuer).setAudience(audience).setExpirationTime(expires).sign(key);
  const comeBack = (cookie: string, query: Record<string, string>) =>
    callback(new NextRequest(`${site}/api/auth/callback/google?${new URLSearchParams(query)}`, { headers: cookie ? { cookie } : {} }));
  const people = async () => (await sql`select count(*)::int as n from users`)[0].n;

  await t.test("sends people to Google with the exact redirect address and PKCE", async () => {
    const { google, flow } = await begin();
    assert.equal(google.origin + google.pathname, "https://accounts.google.com/o/oauth2/v2/auth");
    assert.equal(google.searchParams.get("redirect_uri"), `${site}/api/auth/callback/google`);
    assert.equal(google.searchParams.get("code_challenge"), createHash("sha256").update(flow.verifier).digest("base64url"));
    assert.ok(!google.href.includes(flow.verifier) && !google.href.includes("test-only"));
  });

  await t.test("rejects forged, stale or mismatched returns without creating an account", async () => {
    const cases: [string, (nonce: string) => Promise<string>][] = [
      ["another key", (n) => sign(n, {}, { key: stranger.privateKey })],
      ["another app", (n) => sign(n, {}, { audience: "someone-else" })],
      ["another issuer", (n) => sign(n, {}, { issuer: "https://evil.example" })],
      ["expired", (n) => sign(n, {}, { expires: "-1m" })],
      ["replayed nonce", () => sign("old")],
      ["unverified email", (n) => sign(n, { email_verified: false })],
      ["refused by Google", async () => ""],
    ];
    for (const [name, make] of cases) {
      const { cookie, flow } = await begin();
      idToken = await make(flow.nonce);
      const response = await comeBack(cookie, { code: "c", state: flow.state });
      assert.match(response.headers.get("location")!, /\/login\?error=failed&next=%2Fpricing%23plan-monthly$/, name);
      assert.ok(!Object.entries(cookiesOf(response)).some(([k, v]) => k.endsWith("wwf-session") && v), name);
    }
    const { cookie, flow } = await begin();
    idToken = await sign(flow.nonce);
    exchanged = null;
    for (const response of [await comeBack(cookie, { code: "c", state: "wrong" }), await comeBack("", { code: "c", state: flow.state })])
      assert.match(response.headers.get("location")!, /error=failed/);
    assert.equal(exchanged, null, "a mismatched return never reaches Google");
    assert.match((await comeBack(cookie, { error: "access_denied", state: flow.state })).headers.get("location")!, /error=cancelled/);
    assert.equal(await people(), 0);
  });

  await t.test("signs in, keeps one account per person, and signs out", async () => {
    const signIn = async (change = {}) => {
      const { cookie, flow } = await begin();
      idToken = await sign(flow.nonce, change);
      const response = await comeBack(cookie, { code: "c", state: flow.state });
      assert.equal(response.headers.get("location"), `${site}/pricing#plan-monthly`);
      assert.equal(exchanged!.get("code_verifier"), flow.verifier);
      const [name, value] = Object.entries(cookiesOf(response)).find(([k]) => k.endsWith("wwf-session"))!;
      assert.match(response.headers.getSetCookie().find((c) => c.startsWith(name))!, /HttpOnly; SameSite=lax/i);
      jar = { [name]: value };
      return value;
    };
    const token = await signIn();
    // Existing applications and purchases are stored under the lowercase address.
    assert.equal((await auth())?.user.email, "founder@example.invalid");
    assert.equal((await sql`select 1 from sessions where token_hash = ${token}`).length, 0, "the cookie value itself is never stored");
    await signIn({ name: "Ada L" });
    await Promise.all(later);
    assert.equal(await people(), 1);
    assert.deepEqual(mails.map((m) => m.key), ["welcome"], "one welcome email, on the first sign-in only");
    assert.equal((await auth())?.user.name, "Ada L");

    const current = { ...jar };
    await signOut();
    assert.deepEqual(jar, {});
    jar = current;
    assert.equal(await auth(), null, "a copied cookie stops working after sign-out");
    await signIn();
    await sql`update sessions set expires_at = now() - interval '1 second'`;
    assert.equal(await auth(), null);
  });

  // Each test visitor gets an address of their own, so only the per-email limits apply.
  let visitor = 0;
  const send = (body: unknown, { cookie = "", origin = site, ip = `10.0.0.${++visitor}` } = {}) =>
    emailPost(new NextRequest(`${site}/api/auth/email`, { method: "POST", body: JSON.stringify(body),
      headers: { origin, "content-type": "application/json", "x-forwarded-for": ip, ...(cookie ? { cookie } : {}) } }));
  async function ask(email: string) {
    const response = await send({ email });
    assert.equal(response.status, 200);
    const [name, value] = Object.entries(cookiesOf(response)).find(([k]) => k.endsWith("wwf-email"))!;
    return { cookie: `${name}=${value}`, code: /\b\d{6}\b/.exec(mails.at(-1)!.text)![0] };
  }
  const sessionOf = (response: NextResponse) => Object.entries(cookiesOf(response)).find(([k, v]) => k.endsWith("wwf-session") && v);
  const wrong = (code: string) => String((Number(code) + 1) % 1e6).padStart(6, "0");

  await t.test("an email code opens the same account as Google, once, in the browser that asked", async () => {
    const first = await ask(" Founder@Example.INVALID ");
    assert.equal(mails.at(-1)!.to, "founder@example.invalid");
    assert.match(mails.at(-1)!.text, /expires in 10 minutes/);
    const stored = JSON.stringify(await sql`select * from email_codes`);
    assert.ok(!stored.includes(first.cookie.split("=")[1]), "the browser's half is never stored");
    assert.equal((await send({ code: first.code })).status, 401, "no cookie");
    assert.equal((await send({ code: first.code }, { cookie: (await ask("other@example.invalid")).cookie })).status, 401, "another browser");
    assert.equal((await send({ code: wrong(first.code) }, { cookie: first.cookie })).status, 401);
    const before = mails.length;
    const done = await send({ code: first.code }, { cookie: first.cookie });
    assert.equal(done.status, 200);
    jar = Object.fromEntries([sessionOf(done)!]);
    const session = await auth();
    assert.equal(session?.method, "primary");
    assert.equal(session?.user.name, "Ada", "a code sign-in keeps the name Google gave");
    assert.equal(await people(), 1);
    assert.equal(mails.length, before, "no second welcome");
    assert.equal((await send({ code: first.code }, { cookie: first.cookie })).status, 401, "a code works once");
  });

  await t.test("email codes expire, stop after five tries and are limited per address", async () => {
    const guessed = await ask("guess@example.invalid");
    for (let i = 0; i < 5; i++) assert.equal((await send({ code: wrong(guessed.code) }, { cookie: guessed.cookie })).status, 401);
    assert.equal((await send({ code: guessed.code }, { cookie: guessed.cookie })).status, 401);
    const old = await ask("old@example.invalid");
    await sql`update email_codes set expires_at = now() - interval '1 second' where email = 'old@example.invalid'`;
    assert.equal((await send({ code: old.code }, { cookie: old.cookie })).status, 401);
    const burst = await Promise.all(Array.from({ length: 8 }, () => send({ email: "burst@example.invalid" })));
    assert.equal(burst.filter((r) => r.status === 200).length, 5);
    assert.equal(burst.filter((r) => r.status === 429).length, 3);
    assert.equal(await people(), 1);
  });

  await t.test("rejects other sites and bad input, and says so when mail is down", async () => {
    const count = mails.length;
    assert.equal((await send({ email: "a@example.invalid" }, { origin: "https://evil.example" })).status, 403);
    for (const body of [null, {}, { email: "nope" }, { code: "12345" }, { code: 123456 }]) assert.equal((await send(body)).status, 400);
    for (let i = 0; i < 6; i++) await send({ email: `n${i}@example.invalid` }, { ip: "10.9.9.9" });
    assert.equal((await send({ email: "n7@example.invalid" }, { ip: "10.9.9.9" })).status, 429);
    assert.equal(mails.length, count + 6);
    mailDown = true;
    const failed = await send({ email: "down@example.invalid" });
    assert.equal(failed.status, 502);
    assert.deepEqual(cookiesOf(failed), {});
    mailDown = false;
  });
});
