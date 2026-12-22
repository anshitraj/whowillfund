import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { getApplicationAccess, getSavedApplication, saveApplication } from "../src/lib/application-access";
import { CompanySchema, type Draft } from "../src/lib/auto-apply";
import { getSql } from "../src/lib/db";
import { FREE_MONTHLY, LIFETIME, MONTHLY } from "../src/lib/credit-packs";
import { SITE } from "../src/lib/site";
import { localPostgres } from "./test-postgres";

const database = process.env.APPLICATION_TEST_DATABASE_URL;
delete process.env.DATABASE_URL;
delete process.env.DODO_PAYMENTS_API_KEY;
delete process.env.PRO_EMAILS;

test("unavailable storage cannot grant free drafts or debit credits", async () => {
  const access = await getApplicationAccess("nobody@example.invalid");
  assert.equal(access.available, false);
  assert.equal(access.freeRemaining, 0);
  assert.equal(access.allowed, false);
  assert.equal(access.requiresCredit, false);
});

// Opt in with APPLICATION_TEST_DATABASE_URL pointing to a migrated, disposable Neon DB.
// Never fall back to the app's DATABASE_URL. All model outputs in this suite are fixtures.
test("draft access and billing transactions", async (t) => {
  const close = database ? undefined : await localPostgres();
  if (database) process.env.DATABASE_URL = database;
  const sql = getSql()!;
  const id = randomUUID();
  const email = `free-${id}@example.invalid`;
  const lifetimeEmail = `lifetime-${id}@example.invalid`;
  const proEmail = `pro-${id}@example.invalid`;
  const monthlyEmail = `monthly-${id}@example.invalid`;
  process.env.PRO_EMAILS = proEmail;
  t.after(async () => {
    await sql`delete from lifetime_purchases where user_email=${lifetimeEmail}`;
    await sql`delete from subscriptions where user_email=${monthlyEmail}`;
    await sql`delete from applications where lower(user_email) in (${email}, ${proEmail}, ${lifetimeEmail}, ${monthlyEmail})`;
    await sql`delete from credit_purchases where user_email in (${email}, ${proEmail}, ${lifetimeEmail}, ${monthlyEmail})`;
    await close?.();
  });
  const profile = CompanySchema.parse({
    name: "Demo",
    founders: "A & B",
    traction: "3 users",
    links: "https://demo.example",
    deckUrl: "https://demo.example/deck",
    videoUrl: "https://www.loom.com/share/demo123",
    contactEmail: "founder@example.invalid",
    useOfFunds: "Testing",
  });
  const draft: Draft = {
    submission: "web-form",
    answers: ["Name", "Traction", "Goals"].map((question) => ({ question, answer: "Example" })),
    email: null,
    missing: [],
  };
  const save = (slug: string, overrides: Partial<Parameters<typeof saveApplication>[0]> = {}) =>
    saveApplication({ email, slug, spendCredit: false, pro: false, profile, draft, ...overrides });
  const buy = (user: string, credits: number) =>
    sql`insert into credit_purchases(payment_id,user_email,credits) values(${randomUUID()},${user},${credits})`;

  await t.test("five distinct free programs per account, including concurrent and aliased requests", async () => {
    const fresh = await getApplicationAccess(email);
    assert.deepEqual([fresh.free, fresh.limit, fresh.freeUsed, fresh.freeRemaining], [true, 0, 0, 5]);
    const canonical = "birac-big-biotechnology-ignition-grant";
    const duplicate = await Promise.all([
      save(canonical),
      save("biotechnology-ignition-grant-scheme", { email: email.toUpperCase() }),
    ]);
    assert.ok(duplicate.every((row) => row.saved && row.free));
    assert.equal((await getApplicationAccess(email)).freeUsed, 1);
    const results = await Promise.all(Array.from({ length: FREE_MONTHLY + 1 }, (_, i) =>
      save("draft-" + i, { email: i % 2 ? email : email.toUpperCase() })));
    assert.equal(results.filter((row) => row.saved).length, FREE_MONTHLY - 1);
    const { freeSlug, freeUsed, freeRemaining, allowed } = await getApplicationAccess(email, "another");
    assert.ok(freeSlug);
    assert.deepEqual([freeUsed, freeRemaining, allowed], [5, 0, false]);
    assert.equal((await getApplicationAccess(email, canonical)).free, true);
    const revision = {
      ...profile,
      traction: "6 users",
      links: "https://new.example",
      videoUrl: "https://youtu.be/demo456",
      deckUrl: "https://demo.example/new-deck",
      contactEmail: "team@example.invalid",
    };
    const updated = { ...draft, missing: ["Deck"] };
    assert.equal((await save(freeSlug, { profile: revision, draft: updated })).saved, true);
    assert.deepEqual(await getSavedApplication(email.toUpperCase(), freeSlug), {
      profile: revision,
      draft: updated,
      status: "needs_input",
    });
    assert.equal(await getSavedApplication(proEmail, freeSlug), null);
    assert.equal((await getApplicationAccess(email)).freeUsed, FREE_MONTHLY);
  });

  await t.test("each free slot reopens 30 days after creation and revisions never restart the clock", async () => {
    const canonical = "birac-big-biotechnology-ignition-grant";
    await sql`update applications set created_at=now() - interval '29 days 23 hours'
      where user_email=${email} and program_slug=${canonical}`;
    assert.equal((await getApplicationAccess(email)).freeRemaining, 0);
    await sql`update applications set created_at=now() - interval '30 days'
      where user_email=${email} and program_slug=${canonical}`;
    assert.equal((await save(canonical)).saved, true);
    const reopened = await getApplicationAccess(email, canonical);
    assert.deepEqual([reopened.free, reopened.freeUsed, reopened.freeRemaining], [true, 4, 1]);
    assert.equal((await save("next")).free, true);
    assert.equal((await save("extra")).saved, false);
  });

  await t.test("paid drafts need explicit consent, failed saves cost nothing, revisions are free", async () => {
    await buy(email, 2);
    assert.deepEqual(await save("paid"), { saved: false, needsConsent: true });
    // PostgreSQL rejects the zero byte in a JSONB string, rolling back the debit.
    await assert.rejects(save("paid", { spendCredit: true, profile: { ...profile, name: "\u0000" } }));
    assert.equal((await getApplicationAccess(email)).credits, 2);
    const same = await Promise.all([save("paid", { spendCredit: true }), save("paid", { spendCredit: true })]);
    assert.ok(same.every((row) => row.saved && row.credits === 1));
    const race = await Promise.all([save("third", { spendCredit: true }), save("fourth", { spendCredit: true })]);
    assert.equal(race.filter((row) => row.saved).length, 1);
    assert.equal((await getApplicationAccess(email)).credits, 0);
    assert.equal((await save("paid")).saved, true);
    assert.equal((await getApplicationAccess(email, "paid")).requiresCredit, false);
  });

  await t.test("lifetime has its own monthly limit, then uses credits, and ends on refund", async () => {
    const owner = { email: lifetimeEmail };
    assert.equal((await save("first", owner)).free, true);
    await buy(lifetimeEmail, 15);
    await sql`insert into lifetime_purchases(payment_id, user_email) values(${randomUUID()}, ${lifetimeEmail})`;
    assert.equal((await save("program-1", owner)).saved, true);
    const active = await getApplicationAccess(lifetimeEmail.toUpperCase());
    assert.ok(active.lifetime && active.allowed && !active.requiresCredit);
    assert.deepEqual([active.limit, active.used], [LIFETIME.monthly, 1]);
    await sql`insert into applications(user_email,program_slug,billing_source)
      select ${lifetimeEmail}, 'filler-' || n, 'pro' from generate_series(1, ${LIFETIME.monthly - 1}::int) n`;
    assert.equal((await getApplicationAccess(lifetimeEmail)).requiresCredit, true);
    assert.equal((await getApplicationAccess(lifetimeEmail, "program-1")).requiresCredit, false);
    assert.equal(active.credits, 15);
    await sql`update lifetime_purchases set refunded=true where user_email=${lifetimeEmail}`;
    const revoked = await getApplicationAccess(lifetimeEmail);
    assert.ok(!revoked.lifetime && revoked.free && !revoked.requiresCredit);
    assert.equal(revoked.freeRemaining, FREE_MONTHLY - 1);
    assert.equal((await save("program-1", owner)).saved, true);
    assert.equal((await getApplicationAccess(lifetimeEmail)).credits, 15);
  });

  await t.test("monthly includes 30 new programs in 30 days and stops when it lapses or is refunded", async () => {
    const owner = { email: monthlyEmail };
    await sql`insert into subscriptions(subscription_id,user_email,customer_id,status,paid_until)
      values (${randomUUID()},${monthlyEmail},'c1','active',now() + interval '20 days')`;
    const start = await getApplicationAccess(monthlyEmail);
    assert.ok(start.monthly && start.allowed && !start.lifetime);
    assert.equal(start.limit, MONTHLY.monthly);
    await sql`insert into applications(user_email,program_slug,billing_source)
      select ${monthlyEmail}, 'month-' || n, 'pro' from generate_series(1, ${MONTHLY.monthly - 1}::int) n`;
    const race = await Promise.all([save("last-a", owner), save("last-b", owner)]);
    assert.equal(race.filter((row) => row.saved).length, 1);
    assert.equal((await getApplicationAccess(monthlyEmail)).allowed, false);
    assert.equal((await save("month-1", owner)).saved, true);
    await sql`update applications set created_at=now() - interval '31 days' where user_email=${monthlyEmail} and program_slug='month-2'`;
    assert.equal((await getApplicationAccess(monthlyEmail)).allowed, true);
    for (const change of [sql`update subscriptions set status='cancelled' where user_email=${monthlyEmail}`,
      sql`update subscriptions set status='active', refunded=true where user_email=${monthlyEmail}`,
      sql`update subscriptions set refunded=false, paid_until=now() - interval '4 days' where user_email=${monthlyEmail}`]) {
      await change;
      const ended = await getApplicationAccess(monthlyEmail);
      assert.ok(!ended.monthly && ended.free && ended.limit === 0);
      assert.equal(ended.freeRemaining, FREE_MONTHLY);
    }
  });

  await t.test("legacy drafts are never billed to a pack, Pro uses credits only after the cap", async () => {
    const pro = { email: proEmail, pro: true };
    await sql`insert into applications(user_email,program_slug) values (${proEmail}, 'biotechnology-ignition-grant-scheme')`;
    const canonical = "birac-big-biotechnology-ignition-grant";
    assert.equal((await getApplicationAccess(proEmail, canonical)).existing, true);
    assert.equal((await save(canonical, pro)).saved, true);
    assert.ok(await getSavedApplication(proEmail, canonical));
    await sql`delete from applications where user_email=${proEmail} and program_slug='biotechnology-ignition-grant-scheme'`;
    await sql`insert into applications(user_email,program_slug)
      select ${proEmail.toUpperCase()}, 'legacy-' || n from generate_series(1, ${SITE.proMonthlyApplications - 1}::int) n`;
    await buy(proEmail, 1);
    assert.equal((await getApplicationAccess(proEmail, "new")).requiresCredit, false);
    assert.equal((await save("new", pro)).saved, true);
    assert.equal((await getApplicationAccess(proEmail, "extra")).requiresCredit, true);
    assert.deepEqual(await save("extra", pro), { saved: false, needsConsent: true });
    assert.equal((await save("legacy-1", pro)).saved, true);
    assert.equal((await getApplicationAccess(proEmail)).credits, 1);
    assert.equal((await save("extra", { ...pro, spendCredit: true })).saved, true);
    assert.equal((await getApplicationAccess(proEmail, "more")).allowed, false);
    await buy(proEmail, 3);
    await sql`update credit_purchases set refunded=true where user_email=${proEmail} and credits=3`;
    assert.equal((await getApplicationAccess(proEmail)).credits, 0);
  });
});
