import test from "node:test";
import assert from "node:assert/strict";
import { SEED_PROGRAMS } from "../src/data/programs";
import { contactFile, contactsUnlocked } from "../src/lib/contact-vault";
import { withPitchRoute } from "../src/data/venture-intake";
import type { PitchRoute } from "../src/lib/types";

const paid = { skip: !contactsUnlocked && "needs CONTACTS_KEY" };
const routes = contactFile<PitchRoute>("pitch-routes");
const ventures = SEED_PROGRAMS.filter((p) => p.type === "venture");
const bySlug = new Map(ventures.map((p) => [p.slug, p]));

test("every pitch destination has a source and belongs to an existing venture listing", paid, () => {
  for (const [slug, route] of Object.entries(routes)) {
    const program = bySlug.get(slug);
    assert.ok(program, slug);
    assert.equal(new URL(route.source).protocol, "https:", slug);
    assert.deepEqual(program.pitch, route);
    if (route.confirm) assert.ok(route.note && route.email, slug);
    if (route.email) assert.match(route.email, /^[\w.+-]+@[\w.-]+\.[a-z]{2,}$/i);
  }
  for (const program of ventures) {
    assert.doesNotMatch(program.requirements.join(" "), /[\w.+-]+@[\w.-]+\.[a-z]{2,}/i);
    const emails = program.contacts.filter((c) => /^mailto:/i.test(c.url));
    assert.deepEqual(emails.map((c) => c.url), program.pitch?.email ? [`mailto:${program.pitch.email}`] : [], program.slug);
    assert.deepEqual(withPitchRoute(program), program);
  }
});

test("a feed cannot supply or replace a reviewed pitch inbox", paid, () => {
  const generic = { label: "Office", url: "mailto:office@example.org" };
  const seed = bySlug.get("openspace")!;
  const merged = { ...seed, contacts: [...seed.contacts, generic], pitch: { email: "office@example.org", source: seed.website } };
  assert.equal(withPitchRoute(merged).pitch?.email, routes.openspace.email);
  const other = withPitchRoute({ ...merged, slug: "other-fund" });
  assert.equal(other.pitch, undefined);
  assert.ok(other.contacts.every((contact) => !contact.url.startsWith("mailto:")));
  assert.equal(bySlug.get("icehouse-ventures")?.pitch?.confirm, true);
  assert.match(bySlug.get("icehouse-ventures")!.pitch!.source, /founders/);
  assert.equal(bySlug.get("titan-capital")?.pitch?.email, undefined);
  assert.equal(bySlug.get("elevation-capital")?.pitch?.confirm, true);
  assert.match(bySlug.get("openspace")!.pitch!.note!, /PDF/);
});


test("direct investors come from reviewed program-specific invitations, including aliases", paid, () => {
  for (const venture of ventures) {
    const recipients = new Set<string>();
    for (const person of venture.pitchPartners ?? []) {
      assert.match(person.email, /^[\w.+-]+@[\w.-]+\.[a-z]{2,}$/i);
      assert.equal(new URL(person.source).protocol, "https:");
      assert.ok(person.name.trim() && person.focus.trim() && person.invitation.trim());
      assert.ok(!recipients.has(person.email));
      recipients.add(person.email);
    }
  }
  const anthology = bySlug.get("menlo-anthology-fund")!;
  assert.equal(anthology.pitchPartners?.length, 6);
  assert.deepEqual(bySlug.get("anthology-fund")?.pitchPartners, anthology.pitchPartners);
  assert.equal(withPitchRoute({ ...anthology, slug: "unknown" }).pitchPartners, undefined);
  assert.ok(bySlug.get("reach-capital")?.pitchPartners?.some(p => p.name === "Caoimhe MacRunnels"));
});
