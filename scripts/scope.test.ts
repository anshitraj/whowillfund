import assert from "node:assert/strict";
import test from "node:test";
import { SEED_PROGRAMS } from "../src/data/programs";
import { programsIn } from "../src/lib/countries";
import { inScope } from "../src/lib/scope";

test("a list page covers its own country or topic, and everything without one", () => {
  assert.equal(inScope(SEED_PROGRAMS, {}).length, SEED_PROGRAMS.length);
  assert.deepEqual(inScope(SEED_PROGRAMS, { country: "IN" }), programsIn(SEED_PROGRAMS, "IN"));
  const grants = inScope(SEED_PROGRAMS, { topic: "startup-grants" });
  assert.ok(grants.length > 0 && grants.every((p) => p.type === "grant"));
  assert.equal(inScope(SEED_PROGRAMS, { topic: "no-such-topic" }).length, 0);
});
