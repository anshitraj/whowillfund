import assert from "node:assert/strict";
import test from "node:test";
import { SEED_PROGRAMS } from "../src/data/programs";
import grantContacts from "../src/data/contact-grants.json";
import acceleratorContacts from "../src/data/contact-accelerators.json";
import ventureContacts from "../src/data/contact-venture.json";
import round4Contacts from "../src/data/contact-round4.json";
import { uniquePrograms } from "../src/lib/program-identity";
import { contactOptions, contactsFor, contactTier, programForViewer } from "../src/lib/program-contacts";
import { toCard } from "../src/lib/programs";

const directory = uniquePrograms(SEED_PROGRAMS);
const address = /[\w.+-]+@[\w.-]+\.[a-z]{2,}|mailto:|tel:\+|https?:\/\/(?:www\.)?(?:x\.com|twitter\.com|calendly\.com|cal\.com)\//i;

test("public listings, cards and free application props only reveal available contact methods", () => {
  for (const p of directory) {
    const listing = programForViewer(p);
    assert.doesNotMatch(JSON.stringify(listing), address, p.slug);
    assert.doesNotMatch(JSON.stringify(toCard(p)), address, p.slug);
    assert.deepEqual(contactsFor(p, "free"), { tier: "free" });
    assert.equal(listing.pitchPartners, undefined);
    assert.equal(listing.pitch?.email, undefined);
    assert.deepEqual(listing.contactOptions, toCard(p).contactOptions);
  }
});

test("active plans unlock email independently of draft credits, only Lifetime unlocks X and office calls", () => {
  assert.equal(contactTier({ lifetime: false, monthly: false }), "free");
  assert.equal(contactTier({ lifetime: false, monthly: true }), "monthly");
  assert.equal(contactTier({ lifetime: true, monthly: true }), "lifetime");
  assert.equal(contactTier({ lifetime: true, monthly: false }), "lifetime");
  for (const p of directory) {
    const available = contactOptions(p);
    const monthly = contactsFor(p, "monthly");
    const lifetime = contactsFor(p, "lifetime");
    assert.equal(monthly.direct, undefined);
    assert.equal(Boolean(monthly.pitch?.email || monthly.partners?.length || monthly.inbox), available.email, p.slug);
    assert.deepEqual(monthly.inbox, lifetime.inbox);
    assert.deepEqual(monthly.pitch, lifetime.pitch);
    assert.deepEqual(monthly.partners, lifetime.partners);
    assert.equal(!!lifetime.direct?.length, available.x || available.call, p.slug);
    for (const entry of lifetime.direct ?? []) {
      assert.match(entry.source, /^https?:\/\//);
      assert.ok(!JSON.stringify(monthly).includes(entry.url), p.slug);
      assert.ok(!JSON.stringify(programForViewer(p, "monthly")).includes(entry.url), p.slug);
      if (entry.url.startsWith("tel:")) assert.match(entry.url, /^tel:\+\d{7,15}$/, p.slug);
    }
  }
});

test("a grant support inbox never becomes an investor pitch address", () => {
  const grant = directory.find(p => p.slug === "1517-medici-grants")!;
  const contact = contactsFor(grant, "monthly");
  assert.match(contact.inbox!.purpose, /support/i);
  assert.equal(contact.pitch, undefined);
  assert.equal(programForViewer(grant, "monthly").pitch, undefined);
  const vc = directory.find(p => p.slug === "khosla-ventures")!;
  assert.ok(contactsFor(vc, "monthly").pitch?.email);
  assert.ok(programForViewer(vc, "monthly").pitch?.email);
  const absent = { ...grant, slug: "example-empty", contacts: [] };
  assert.equal(contactOptions(absent).email, false);
  assert.equal(contactsFor(absent, "lifetime").inbox, undefined);
});

test("contact sources refer to existing listings and an official evidence page", () => {
  for (const [slug, value] of Object.entries({ ...grantContacts, ...acceleratorContacts, ...ventureContacts, ...round4Contacts })) {
    assert.ok(SEED_PROGRAMS.some(p => p.slug === slug), slug);
    assert.match(value.source, /^https?:\/\//, slug);
    if ("email" in value) {
      assert.ok("purpose" in value && value.purpose, slug);
      assert.match(String(value.email), /^[^\s@]+@[^\s@]+\.[^\s@]+$/, slug);
    }
  }
});
