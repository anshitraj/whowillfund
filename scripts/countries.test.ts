import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import test from "node:test";
import { PROGRAM_PLACES } from "../src/data/program-places";
import { SEED_PROGRAMS } from "../src/data/programs";
import {
  AREAS,
  cleanPlaces,
  COUNTRIES,
  countryFromSlug,
  countrySlug,
  placesOf,
  placeSummary,
  programsIn,
  reach,
} from "../src/lib/countries";
import { deadlineLines } from "../src/lib/deadline";

const program = (slug: string) => SEED_PROGRAMS.find((p) => p.slug === slug)!;

test("every country has a flag file and a unique page address", () => {
  const slugs = new Set<string>();
  for (const code of Object.keys(COUNTRIES)) {
    assert.ok(existsSync(`public/flags/${code}.svg`), code);
    const slug = countrySlug(code);
    assert.match(slug, /^[a-z]+(-[a-z]+)*$/);
    assert.equal(countryFromSlug(slug), code);
    slugs.add(slug);
  }
  assert.equal(slugs.size, Object.keys(COUNTRIES).length);
});

test("places only use known programs, countries and areas", () => {
  const slugs = new Set(SEED_PROGRAMS.map((p) => p.slug));
  for (const slug of PROGRAM_PLACES.keys()) assert.ok(slugs.has(slug), slug);
  for (const [key, area] of Object.entries(AREAS)) for (const c of area.members) assert.ok(COUNTRIES[c], `${key}: ${c}`);
  for (const p of SEED_PROGRAMS) {
    const places = placesOf(p);
    assert.ok(places.length, p.slug);
    for (const x of places) assert.ok(x === "global" || COUNTRIES[x] || AREAS[x], `${p.slug}: ${x}`);
  }
});

test("a national grant is listed only under its own country", () => {
  const sg = program("startup-sg-founder");
  assert.equal(reach(sg, "SG"), 0);
  assert.equal(reach(sg, "JP"), null);
  assert.equal(reach(program("eic-accelerator"), "NO"), 1);
  assert.equal(reach(program("eic-accelerator"), "CA"), null);
  assert.equal(reach(program("y-combinator"), "IN"), 2);
  const india = programsIn(SEED_PROGRAMS, "IN");
  assert.ok(india.length > 0 && india.every((p) => !placesOf(p).includes("global")));
});

test("restricted programs tagged worldwide do not show as global", () => {
  assert.deepEqual(placesOf(program("bravo-venture-fellowship")), ["US"]);
});

test("summaries stay short and extracted codes are checked", () => {
  assert.equal(placeSummary(["AT", "HR"]), "Austria, Croatia");
  assert.equal(placeSummary(["AT", "HR", "CZ", "HU"]), "Austria, Croatia + 2 more");
  assert.deepEqual(cleanPlaces(["in", "EU", "ZZ", "IN"]), ["IN", "eu"]);
  assert.equal(cleanPlaces(["ZZ"]), undefined);
});

test("deadline cell shows the date and what is left", () => {
  const now = new Date("2026-12-22T12:00:00Z");
  const p = { cadence: "rounds", status: "open", deadline: "2026-12-31" } as const;
  assert.deepEqual(deadlineLines(p, now), { main: "Dec 31, 2026", sub: "9 days left", tone: "soon" });
  assert.equal(deadlineLines(p, null).main, "Dec 31, 2026");
  assert.equal(deadlineLines({ ...p, deadline: "2026-12-23" }, now).sub, "1 day left");
  assert.equal(deadlineLines({ ...p, deadline: "2026-12-22" }, now).sub, "Closes today");
  assert.match(deadlineLines({ ...p, deadline: "2026-12-01" }, now).sub, /^Closed/);
  assert.deepEqual(deadlineLines({ ...p, status: "upcoming", deadline: null, opensAt: "2027-01-04" }, now), {
    main: "Opens Jan 4, 2027",
    sub: "in 13 days",
    tone: "upcoming",
  });
  assert.equal(deadlineLines({ cadence: "rolling", status: "open" }, now).main, "No deadline");
});
