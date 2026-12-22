import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import test from "node:test";
import { SEED_PROGRAMS } from "../src/data/programs";
import { benefits, considerations, hasPartnerPerks, partnerOffers } from "../src/lib/program-details";

const program = (slug: string) => SEED_PROGRAMS.find((p) => p.slug === slug)!;

test("each listing has benefits and trade-offs, and every partner has a local logo", () => {
  for (const p of SEED_PROGRAMS) {
    for (const items of [benefits(p), considerations(p)]) {
      assert.ok(items.length && items.every((s) => s.trim().length > 0), p.slug);
    }
    const { providers } = partnerOffers(p);
    for (const { file } of providers) {
      assert.ok(hasPartnerPerks(p), p.slug);
      assert.ok(existsSync("public/marks/" + file), file);
    }
  }
});

test("credit terms stay with their own program", () => {
  const yc = partnerOffers(program("y-combinator"));
  assert.ok(yc.providers.some((p) => p.name === "Google Cloud"));
  assert.equal(yc.terms, undefined);
  const ts = partnerOffers(program("techstars"));
  assert.equal(ts.providers.length, 3);
  assert.match(ts.terms!, /100,000.*24 months/);
  assert.equal(partnerOffers(program("z47")).providers.length, 0);
});

test("equity and optional investments are clear", () => {
  assert.ok(considerations(program("y-combinator")).some((item) => item.includes("7%")));
  assert.ok(benefits(program("z-fellows")).some((item) => item.includes("Optional")));
  assert.ok(!benefits(program("ai-grant")).includes("Non-dilutive capital"));
  assert.ok(!benefits(program("t-hub-hyderabad")).includes("You keep your equity"));
  assert.match(considerations(program("tips")).join(" "), /operator investment/);
});

test("broad region tags do not override restrictions and variable awards keep their details", () => {
  const restricted = program("bravo-venture-fellowship");
  assert.ok(!benefits(restricted).includes("Open to applicants worldwide"));
  const amount = "Varies (≥ €50K)";
  assert.ok(benefits({ ...restricted, amount }).includes(amount));
});
