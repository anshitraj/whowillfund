import assert from "node:assert/strict";
import test from "node:test";
import { SEED_PROGRAMS } from "../src/data/programs";
import { contactFile, contactsUnlocked } from "../src/lib/contact-vault";
import { uniquePrograms } from "../src/lib/program-identity";
import { contactOptions, contactsFor, contactTier, programForViewer } from "../src/lib/program-contacts";
import { toCard } from "../src/lib/programs";

type Reviewed = { source: string; email?: string; purpose?: string; x?: string };
const paid = { skip: !contactsUnlocked && "needs CONTACTS_KEY" };
const grantContacts = contactFile<Reviewed>("grants");
const acceleratorContacts = contactFile<Reviewed>("accelerators");
const ventureContacts = contactFile<Reviewed>("venture");
const round4Contacts = contactFile<Reviewed>("round4");
const directory = uniquePrograms(SEED_PROGRAMS);
const address = /[\w.+-]+@[\w.-]+\.[a-z]{2,}|mailto:|tel:\+|https?:\/\/(?:www\.)?(?:x\.com|twitter\.com|calendly\.com|cal\.com)\//i;

test("public listings, cards and free application props only reveal available contact methods", paid, () => {
  for (const p of directory) {
    const listing = programForViewer(p);
    assert.doesNotMatch(JSON.stringify(listing), address, p.slug);
    assert.doesNotMatch(JSON.stringify(toCard(p)), address, p.slug);
    assert.deepEqual(contactsFor(p, "free"), { tier: "free" });
    // Names and personal profiles are part of the paid contacts too.
    assert.doesNotMatch(JSON.stringify([listing, toCard(p)]), /linkedin\.com\/in\//i, p.slug);
    assert.equal(listing.pitchPartners, undefined);
    assert.equal(listing.pitch?.email, undefined);
    assert.deepEqual(listing.contactOptions, toCard(p).contactOptions);
  }
});

test("active plans unlock email independently of draft credits, only Lifetime unlocks X and office calls", paid, () => {
  assert.equal(contactTier({ lifetime: false, monthly: false }), "free");
  assert.equal(contactTier({ lifetime: false, monthly: true }), "monthly");
  assert.equal(contactTier({ lifetime: true, monthly: true }), "lifetime");
  assert.equal(contactTier({ lifetime: true, monthly: false }), "lifetime");
  for (const p of directory) {
    const available = contactOptions(p);
    const monthly = contactsFor(p, "monthly");
    const lifetime = contactsFor(p, "lifetime");
    assert.equal(monthly.direct, undefined);
    assert.equal(Boolean(monthly.pitch?.email || monthly.partners?.length || monthly.inbox || monthly.people?.some((x) => x.email)), available.email, p.slug);
    // The locked window may only promise a pitch email or an inbox the buyer then receives.
    assert.equal(Boolean(available.pitch), Boolean(monthly.pitch?.email || monthly.partners?.length), p.slug);
    assert.equal(available.purpose, monthly.inbox?.purpose, p.slug);
    assert.deepEqual(monthly.inbox, lifetime.inbox);
    assert.deepEqual(monthly.pitch, lifetime.pitch);
    assert.deepEqual(monthly.partners, lifetime.partners);
    assert.equal(monthly.people?.length ?? 0, available.people ?? 0, p.slug);
    assert.equal(monthly.people?.filter((x) => x.email).length ?? 0, available.peopleEmails ?? 0, p.slug);
    assert.ok(!monthly.people?.some((x) => x.x), p.slug);
    assert.deepEqual(monthly.linkedin, lifetime.linkedin);
    assert.equal(!!lifetime.direct?.length, available.x || available.call, p.slug);
    for (const entry of lifetime.direct ?? []) {
      assert.match(entry.source, /^https?:\/\//);
      assert.ok(!JSON.stringify(monthly).includes(entry.url), p.slug);
      assert.ok(!JSON.stringify(programForViewer(p, "monthly")).includes(entry.url), p.slug);
      if (entry.url.startsWith("tel:")) assert.match(entry.url, /^tel:\+\d{7,15}$/, p.slug);
    }
  }
});

test("a grant support inbox never becomes an investor pitch address", paid, () => {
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

test("contact sources refer to existing listings and an official evidence page", paid, () => {
  for (const [slug, value] of Object.entries({ ...grantContacts, ...acceleratorContacts, ...ventureContacts, ...round4Contacts })) {
    assert.ok(SEED_PROGRAMS.some(p => p.slug === slug), slug);
    assert.match(value.source, /^https?:\/\//, slug);
    if ("email" in value) {
      assert.ok("purpose" in value && value.purpose, slug);
      assert.match(String(value.email), /^[^\s@]+@[^\s@]+\.[^\s@]+$/, slug);
    }
  }
});

test("the contact directory holds professional contacts with a source, and never replaces a reviewed one", paid, () => {
  const personal = /@(?:gmail|googlemail|yahoo|hotmail|outlook|live|icloud|me|aol|proton|protonmail|qq|163)\./i;
  const mailbox = /^[\w.+'-]+@[\w-]+(?:\.[\w-]+)*\.[a-z]{2,}$/i;
  type Entry = {
    source: string; email?: string; emailSource?: string; purpose?: string; linkedin?: string; phone?: string; x?: string;
    people?: { name: string; title: string; source: string; email?: string; emailSource?: string; checkedAt?: string; linkedin?: string; x?: string }[];
  };
  for (const [slug, entry] of Object.entries(contactFile<Entry>("directory"))) {
    const program = directory.find((p) => p.slug === slug);
    assert.ok(program, slug);
    assert.match(entry.source, /^https?:\/\//, slug);
    if (entry.email) {
      assert.match(entry.email, mailbox, slug);
      assert.ok(entry.purpose && entry.emailSource, slug);
      if (program.type === "venture") assert.notEqual(program.pitch?.email, entry.email, slug);
    }
    if (entry.linkedin) assert.match(entry.linkedin, /^https:\/\/www\.linkedin\.com\/(?:company|school|showcase)\/[^/?#]+$/, slug);
    const names = new Set<string>();
    for (const person of entry.people ?? []) {
      assert.ok(person.name.trim() && person.title.trim() && !names.has(person.name), slug);
      names.add(person.name);
      assert.match(person.source, /^https?:\/\//, slug);
      if (person.linkedin) assert.match(person.linkedin, /^https:\/\/www\.linkedin\.com\/in\/[^/?#]+$/, slug);
      if (person.email) {
        assert.match(person.email, mailbox, slug);
        assert.doesNotMatch(person.email, personal, slug);
        // Buyers see which addresses were published and which were found and checked.
        assert.ok(Boolean(person.emailSource) !== Boolean(person.checkedAt), slug + " " + person.name);
      }
    }
    const reviewedX = { ...grantContacts, ...acceleratorContacts, ...ventureContacts, ...round4Contacts }[slug];
    if (reviewedX?.x) assert.ok(contactsFor(program, "lifetime").direct!.some((d) => d.url === reviewedX.x), slug);
  }
});

test("a venture firm's general inbox is labelled, and never becomes the address a pitch draft uses", paid, () => {
  for (const p of directory.filter((x) => x.type === "venture")) {
    const paid = contactsFor(p, "monthly");
    if (!paid.inbox) continue;
    assert.notEqual(paid.inbox.email, paid.pitch?.email, p.slug);
    assert.ok(paid.inbox.purpose, p.slug);
    assert.equal(programForViewer(p, "monthly").pitch?.email, p.pitch?.email, p.slug);
  }
});
