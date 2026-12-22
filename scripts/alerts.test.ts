import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { pickAlerts, sendAlerts } from "../src/lib/alerts";
import { CompanySchema } from "../src/lib/auto-apply";
import { getSql } from "../src/lib/db";
import type { ProgramCard } from "../src/lib/types";
import { localPostgres } from "./test-postgres";

require.cache[require.resolve("../src/auth")] = { exports: { auth: async () => null }, loaded: true } as NodeJS.Module;
const now = new Date("2026-12-24T08:00:00Z");
const company = CompanySchema.parse({ name: "Acme", oneLiner: "Clinic scheduling", sectors: ["health"], stage: "pre-seed", region: "us" });
const card = (slug: string, extra: Partial<ProgramCard> = {}): ProgramCard => ({
  slug, name: slug, org: slug, type: "grant", summary: "", amount: "$50K", equity: "None", sectors: ["health"], stages: ["pre-seed"],
  regions: ["us"], cadence: "rolling", status: "open", deadline: null, opensAt: null, website: `https://${slug}.example`,
  applyUrl: `https://${slug}.example`, addedAt: "2026-12-20", ...extra,
} as ProgramCard);

test("alerts hold only fitting, open programs, with close deadlines first and nothing repeated", () => {
  const cards = [
    card("fresh"), card("closing", { deadline: "2026-12-30", cadence: "batch", addedAt: "2026-01-01" }),
    card("closing-new", { deadline: "2026-12-28", cadence: "batch" }),
    card("old", { addedAt: "2026-11-01" }), card("later", { deadline: "2027-03-01", cadence: "batch", addedAt: "2026-01-01" }),
    card("passed", { deadline: "2026-12-22", cadence: "batch" }), card("closed", { status: "closed" }),
    card("other-sector", { sectors: ["gaming"] }), card("other-region", { regions: ["africa"] }),
    card("not-open-yet", { status: "upcoming", opensAt: "2027-01-10" }),
  ];
  const keys = (sent: string[]) => pickAlerts(company, cards, new Set(sent), now).map((a) => `${a.kind}:${a.card.slug}`);
  assert.deepEqual(keys([]), ["deadline:closing-new", "deadline:closing", "new:fresh"]);
  assert.deepEqual(keys(["deadline:closing-new", "deadline:closing", "new:fresh", "new:closing-new"]), []);
  const many = Array.from({ length: 9 }, (_, i) => card(`due-${i}`, { deadline: "2026-12-30", cadence: "batch", addedAt: "2026-01-01" }));
  const mixed = pickAlerts(company, [...many, card("a"), card("b"), card("c")], new Set(), now);
  assert.equal(mixed.length, 5);
  assert.equal(mixed.filter((a) => a.kind === "new").length, 2);
});

test("only paid accounts with alerts on are emailed, once, and the link turns alerts off", async (t) => {
  t.after(await localPostgres());
  const sql = getSql()!;
  Object.assign(process.env, { RESEND_API_KEY: "fixture", EMAIL_FROM: "test@example.invalid" });
  const run = () => sendAlerts({ now, programs: [card("fresh")] });
  const mails: { to: string[]; text: string; headers: Record<string, string> }[] = [];
  let down = true;
  t.mock.method(globalThis, "fetch", async (_url: string, options: RequestInit) => {
    if (down) return new Response(null, { status: 500 });
    mails.push(JSON.parse(String(options.body)));
    return Response.json({ id: "fixture" });
  });
  for (const name of ["monthly", "lifetime", "free", "lapsed", "off"])
    await sql`insert into companies(user_email,profile) values (${name + "@example.invalid"}, ${JSON.stringify(company)})`;
  await sql`insert into lifetime_purchases(payment_id,user_email) values ('1','lifetime@example.invalid'), ('2','off@example.invalid')`;
  await sql`insert into subscriptions(subscription_id,user_email,customer_id,status,paid_until) values
    ('1','monthly@example.invalid','c','active',now() + interval '9 days'), ('2','lapsed@example.invalid','c','cancelled',now())`;
  await sql`insert into alert_settings(user_email,enabled) values ('off@example.invalid',false)`;
  assert.deepEqual(await run(), { accounts: 2, sent: 0, failed: 2 });
  down = false;
  assert.equal((await run()).sent, 2);
  assert.deepEqual(mails.map((m) => m.to[0]).sort(), ["lifetime@example.invalid", "monthly@example.invalid"]);
  assert.match(mails[0].text, /1 new match for|1 new match/);
  assert.equal((await run()).sent, 0);

  const { POST } = await import("../src/app/api/alerts/route");
  const link = /<(.+)>/.exec(mails[0].headers["List-Unsubscribe"])![1];
  assert.equal((await POST(new Request(link, { method: "POST" }))).status, 303);
  assert.equal((await POST(new Request(link.replace(/token=.+/, "token=bad"), { method: "POST" }))).status, 400);
  assert.equal((await POST(new Request(link.replace(/token=.+/, "token=" + randomUUID()), { method: "POST" }))).status, 303);
  const [off] = await sql`select enabled from alert_settings where user_email=${mails[0].to[0]}`;
  assert.equal(off.enabled, false);
});
