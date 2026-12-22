import assert from "node:assert/strict";
import test from "node:test";
import { SEED_PROGRAMS } from "../src/data/programs";
import { applyFacts, ownSite, type Facts } from "../src/lib/crawler/facts";
import { mergeProgram } from "../src/lib/program-identity";
import type { Program } from "../src/lib/types";

const today = "2026-12-23";
const base: Program = { ...SEED_PROGRAMS[0], amount: "Varies", amountUsd: undefined, deadline: null, opensAt: null, status: "closed" };
const page = "Round 5 is open. Applications close on 31 January 2027 at 5pm. Each startup receives up to $50,000 in grant funding.";
const facts: Facts = {
  aboutThisProgram: true, status: "open", statusQuote: "Round 5 is open.",
  deadline: "2027-01-31", deadlineQuote: "Applications close on 31 January 2027",
  opensAt: null, opensQuote: null,
  amount: "Up to $50,000", amountUsd: 50_000, amountQuote: "up to $50,000 in grant funding",
};

test("facts quoted on the page are applied", () => {
  const r = applyFacts(base, facts, page, today);
  assert.equal(r.program.deadline, "2027-01-31");
  assert.equal(r.program.amount, "Up to $50,000");
  assert.equal(r.status, "open");
});

test("facts without a matching quote are ignored", () => {
  assert.equal(applyFacts(base, { ...facts, deadlineQuote: "Applications close on 31 March 2027" }, page, today).program.deadline, null);
  assert.equal(applyFacts(base, { ...facts, deadline: "2027-02-28" }, page, today).program.deadline, null);
  assert.equal(applyFacts(base, { ...facts, deadline: "2028-01-31" }, page, today).program.deadline, null);
  assert.equal(applyFacts(base, { ...facts, amount: "Up to $90,000" }, page, today).program.amount, "Varies");
  assert.equal(applyFacts(base, { ...facts, statusQuote: "Apply today" }, page, today).status, null);
  assert.equal(applyFacts(base, { ...facts, aboutThisProgram: false }, page, today).changes.length, 0);
});

test("a stated amount is never replaced", () => {
  assert.equal(applyFacts({ ...base, amount: "$25K" }, facts, page, today).program.amount, "$25K");
});

test("news sites are not taken for a program's own site", () => {
  assert.equal(ownSite("capitalone.com", "Mobility Accelerator", "Capital One"), true);
  assert.equal(ownSite("ycombinator.com", "Y Combinator", "Y Combinator"), true);
  assert.equal(ownSite("geekwire.com", "Mobility Accelerator", "Capital One"), false);
  assert.equal(ownSite("startupsmagazine.co.uk", "AWS UK Semiconductor Accelerator", "Amazon Web Services"), false);
});

test("a newer check fills a missing amount and keeps a stated one", () => {
  const seed = { ...base, lastVerified: "2026-12-20" };
  const found = { ...seed, amount: "$50K", amountUsd: 50_000, lastVerified: "2026-12-22" };
  assert.equal(mergeProgram(seed, found, "open", "2026-12-22").amount, "$50K");
  assert.equal(mergeProgram({ ...seed, amount: "$10K" }, found, "open", "2026-12-22").amount, "$10K");
});
