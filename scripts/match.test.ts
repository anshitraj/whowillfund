import test from "node:test";
import assert from "node:assert/strict";
import { SEED_PROGRAMS } from "../src/data/programs";
import { mergeProgram, programId, uniquePrograms } from "../src/lib/program-identity";
import { matchPrograms, splitMatches, topPicks, fitsMandate } from "../src/lib/match";
import { programPhase } from "../src/lib/deadline";
import { detectAudience, detectSectors } from "../src/lib/analyze/heuristics";
import { extractSignals } from "../src/lib/analyze/extract";
import type { StartupProfile } from "../src/lib/types";

const tally: StartupProfile = {
  domain: "tallythis.xyz",
  name: "TallyThis",
  oneLiner: "Accounting automation for Indian accountants, bank statements and invoices.",
  stage: "idea",
  sectors: ["fintech", "b2b-saas"],
  region: "india",
  confidence: 0.9,
  signals: [],
  ageDays: null,
  audience: [],
  method: "ai",
};
const today = new Date("2026-12-20T12:00:00Z");
const aleo = SEED_PROGRAMS.find((p) => p.slug === "aleo-network-foundation-developer-grants")!;
const yc = SEED_PROGRAMS.find((p) => p.slug === "y-combinator")!;

test("early closure blocks new drafts and tomorrow's window is not open today", () => {
  const closed = { ...yc, status: "closed" as const, deadline: "2026-12-24" };
  assert.equal(programPhase(closed, today).phase, "ended");
  assert.equal(matchPrograms(tally, [closed], today).length, 0);
  const next = programPhase({ ...closed, opensAt: "2026-12-21" }, today);
  assert.equal(next.phase, "upcoming");
  assert.equal(next.days, 1);
});

test("routine status checks preserve editorial corrections and newer official deadlines", () => {
  const seed = { ...yc, lastVerified: "2026-12-20" };
  const snapshot = { ...seed, name: "Outdated", deadline: "2027-03-12", lastVerified: "2026-01-01" };
  const verified = mergeProgram(seed, snapshot, "closed", "2026-12-21");
  assert.equal(verified.name, seed.name);
  assert.equal(verified.status, "closed");
  assert.equal(verified.deadline, seed.deadline);
  const refreshed = mergeProgram(seed, { ...snapshot, lastVerified: "2026-12-21" }, "open", "2026-12-22");
  assert.equal(refreshed.deadline, snapshot.deadline);
});

test("BIRAC appears once even for older saved rankings that contain both names", () => {
  const old = "biotechnology-ignition-grant-scheme";
  const current = "birac-big-biotechnology-ignition-grant";
  const cards = uniquePrograms(SEED_PROGRAMS);
  assert.equal(cards.filter((p) => programId(p.slug) === current).length, 1);
  assert.equal(cards.find((p) => programId(p.slug) === current)?.slug, current);
  const profile: StartupProfile = { ...tally, sectors: ["health", "biotech"] };
  const all = matchPrograms(profile, SEED_PROGRAMS, today);
  assert.equal(new Set(all.map((m) => programId(m.card.slug))).size, all.length);
  const ranked = matchPrograms({ ...profile, ranked: [old, current, old] }, cards, today);
  assert.deepEqual(ranked.map((m) => m.card.slug), [current]);
});

test("TallyThis receives relevant India and global opportunities without blockchain-only grants", () => {
  for (const stage of ["idea", "pre-seed"] as const) {
    const matches = matchPrograms({ ...tally, stage }, SEED_PROGRAMS, today);
    assert.ok(matches.some((m) => m.card.slug === "accel-atoms"));
    assert.ok(matches.some((m) => m.card.slug === yc.slug));
    assert.ok(matches.every((m) => m.card.sectors[0] !== "web3"));
    assert.ok(matches.every((m) => !/aleo|iimb-b-founders|hub71-climatetech|upekkha/.test(m.card.slug)));
    assert.ok(matches.filter((m) => m.card.slug.includes("surge")).length <= 1);
  }
});

test("overlapping secondary tags and AI ranking cannot override eligibility", () => {
  assert.ok(aleo.sectors.includes("fintech"));
  assert.equal(fitsMandate({ ...aleo, sectors: ["fintech", "web3"] }, tally.sectors), false);
  assert.equal(fitsMandate(aleo, ["web3"]), true);
  assert.equal(matchPrograms({ ...tally, ranked: [aleo.slug] }, [aleo], today).length, 0);
  const web3: StartupProfile = { ...tally, sectors: ["web3", "open-source"], audience: ["open-source"] };
  assert.equal(matchPrograms(web3, [aleo], today).length, 1);
});

test("stage, region, founder restrictions and passed deadlines exclude incompatible opportunities", () => {
  assert.deepEqual(
    matchPrograms(
      tally,
      [
        { ...yc, stages: ["seed"] },
        { ...yc, regions: ["canada"] },
        { ...yc, audience: ["students"] },
        { ...yc, deadline: "2026-12-01" },
      ],
      today,
    ),
    [],
  );
});

test("top picks follow relevance without quotas or duplicates", () => {
  const cards = ["a", "b", "c", "d"].map((slug) => ({ ...yc, slug }));
  const matches = matchPrograms({ ...tally, ranked: ["b", "a", "d"] }, cards, today);
  assert.deepEqual(
    topPicks(matches).map((m) => m.card.slug),
    ["b", "a", "d"],
  );
  assert.deepEqual(matchPrograms({ ...tally, ranked: [] }, cards, today), []);
});

test("ordinary fintech and AI token language does not imply Web3 in the fallback", () => {
  const sectors = detectSectors({
    ...extractSignals(""),
    description: "Accounting automation with AI tokens and digital wallet payments",
  });
  assert.ok(sectors.includes("fintech"));
  assert.ok(!sectors.includes("web3"));
});

test("a page truncated in a style or script cannot invent funding or sector signals", () => {
  for (const tag of ["script", "style", "svg", "noscript"]) {
    const site = extractSignals("<h1>Accounting for teams</h1><" + tag + ">crypto blockchain Series C");
    assert.equal(site.text, "Accounting for teams");
    assert.deepEqual(site.fundingMentions, []);
    assert.ok(!detectSectors(site).includes("web3"));
  }
});

test("nonprofit profiles exclude equity funds and retain eligible grants", () => {
  const nonprofit: StartupProfile = { ...tally, audience: ["nonprofit"], sectors: ["edtech"] };
  const matches = matchPrograms(nonprofit, [
    { ...yc, slug: "fund", type: "venture" },
    { ...yc, slug: "equity", type: "accelerator", equity: "6%" },
    { ...yc, slug: "charity", type: "grant", audience: ["nonprofit"], equity: "None" },
  ]);
  assert.deepEqual(matches.map(({ card }) => card.slug), ["charity"]);
  assert.deepEqual(detectAudience(extractSignals("Software for nonprofit customers"), []), []);
});

test("platform requirements and rebranded programs survive saved AI rankings", () => {
  const profile: StartupProfile = { ...tally, region: "global", stage: "seed", sectors: ["devtools"],
    ranked: ["workers-launchpad", "github-secure-open-source-fund"] };
  assert.deepEqual(matchPrograms(profile, SEED_PROGRAMS), []);
  const developer = { ...profile, oneLiner: "Developer tools built on Cloudflare Workers" };
  assert.equal(matchPrograms(developer, SEED_PROGRAMS)[0]?.card.slug, "workers-launchpad");
  assert.equal(programId("elemental-excelerator-program"), "elemental-impact");
  assert.equal(uniquePrograms(SEED_PROGRAMS).filter((c) => programId(c.slug) === "elemental-impact").length, 1);
});

test("incidental words, broad consumer tags and a company's own program are insufficient", () => {
  const sectors = detectSectors(extractSignals("<h1>Django workspace for clients</h1>"));
  assert.ok(!sectors.some((s) => ["social-impact", "deeptech", "devtools"].includes(s)));
  const games = SEED_PROGRAMS.find((p) => p.name === "BITKRAFT Ventures")!;
  assert.equal(fitsMandate(games, ["edtech", "consumer"]), false);
  assert.equal(fitsMandate(games, ["gaming"]), true);
  assert.equal(matchPrograms(tally, [{ ...yc, website: "https://www.tallythis.xyz/fund" }]).length, 0);
});

test("Y Combinator is never buried or lost behind specialists", () => {
  const cards = uniquePrograms(SEED_PROGRAMS);
  for (const [stage, region] of [["pre-seed", "india"], ["seed", "us"], ["seed", "global"]] as const) {
    const all = matchPrograms({ ...tally, stage, region }, cards, today);
    assert.ok(all.findIndex((m) => m.card.slug === "y-combinator") <= 9, `${stage} ${region}`);
  }
  assert.ok(!matchPrograms({ ...tally, stage: "series-a" }, cards, today).some((m) => m.card.slug === "y-combinator"));
});

test("programs left out of a ranking stay available as looser fits", () => {
  const cards = uniquePrograms(SEED_PROGRAMS);
  const all = matchPrograms(tally, cards, today).map((m) => m.card.slug);
  const { matches, useful } = splitMatches({ ...tally, ranked: ["y-combinator", "accel-atoms"] }, cards, today);
  assert.deepEqual(matches.map((m) => m.card.slug), ["y-combinator", "accel-atoms"]);
  assert.deepEqual([...matches, ...useful].map((m) => m.card.slug).sort(), [...all].sort());
  const open = splitMatches({ ...tally, region: "global" }, cards, today);
  assert.ok(open.matches.every((m) => !m.warnings.length));
  assert.ok(open.useful.length > 0 && open.useful.every((m) => m.warnings.length));
});

test("a program that needs a move abroad is never a top pick", () => {
  const abroad = { ...yc, slug: "abroad", eligibilityNote: "Requires setting up operations in Qatar." };
  const all = matchPrograms(tally, [abroad, yc], today);
  assert.deepEqual(all.find((m) => m.card.slug === "abroad")?.warnings, ["Requires moving or setting up locally"]);
  assert.deepEqual(topPicks(all).map((m) => m.card.slug), ["y-combinator"]);
});

test("chance starts from the published rate and stays in a narrow band around it", async () => {
  const { estimateChance } = await import("../src/lib/odds");
  const loose = estimateChance(yc, 50);
  const tight = estimateChance(yc, 120);
  assert.equal(loose.basis, "published");
  assert.ok(loose.pct < tight.pct);
  assert.ok(tight.pct <= loose.basePct * 3);
  assert.equal(tight.label, "Long shot");
  assert.ok(estimateChance(yc, 120, 1).pct < tight.pct);
  const unknown = estimateChance({ ...yc, slug: "no-such-program", type: "grant", sectors: ["web3"] }, 90);
  assert.equal(unknown.basis, "typical");
  assert.match(unknown.explain, /publishes no rate/);
});

test("every match carries a chance", () => {
  for (const m of matchPrograms(tally, SEED_PROGRAMS, today)) {
    assert.ok(m.chance.pct > 0 && m.chance.pct <= 60, m.card.slug);
  }
});
