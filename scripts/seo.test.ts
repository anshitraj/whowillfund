import assert from "node:assert/strict";
import test from "node:test";
import { SEED_PROGRAMS } from "../src/data/programs";
import robots from "../src/app/robots";
import { JsonLd } from "../src/components/json-ld";
import { countryFromSlug, inSentence } from "../src/lib/countries";
import { programFacts, programJsonLd } from "../src/lib/seo";
import { liveTopics, TOPICS, TYPE_TOPIC } from "../src/lib/topics";

test("topic addresses are unique and every funding type has a page", () => {
  const slugs = TOPICS.map((t) => t.slug);
  assert.equal(new Set(slugs).size, slugs.length);
  const live = new Set(liveTopics(SEED_PROGRAMS).map((t) => t.slug));
  for (const slug of Object.values(TYPE_TOPIC)) assert.ok(live.has(slug), slug);
  // Linked from the footer on every page.
  for (const slug of ["ai", "web3", "climate", "open-source"]) assert.ok(live.has(slug), slug);
});

test("AI agents may read public pages but not private ones", () => {
  const rules = robots().rules as { userAgent: string | string[]; allow: string; disallow: string[] }[];
  const agents = rules.find((r) => Array.isArray(r.userAgent))!;
  for (const bot of ["OAI-SearchBot", "Claude-SearchBot", "PerplexityBot", "GPTBot"]) assert.ok(agents.userAgent.includes(bot), bot);
  for (const rule of rules) {
    assert.equal(rule.allow, "/");
    for (const path of ["/api/", "/dashboard", "/auto-apply", "/results"]) assert.ok(rule.disallow.includes(path), path);
  }
});

test("every listing has a complete fact line and structured data", () => {
  for (const p of SEED_PROGRAMS) {
    assert.doesNotMatch(programFacts(p), /undefined|null|\bNaN\b|\.\./, p.slug);
    assert.equal(programJsonLd(p, [["Home", "/"], [p.name, `/p/${p.slug}`]]).length, 2);
  }
});

test("listing text cannot break out of the structured data tag", () => {
  const html = JsonLd({ graph: [{ name: "</script><script>alert(1)</script>" }] }).props.dangerouslySetInnerHTML.__html;
  assert.doesNotMatch(html, /</);
  assert.equal(JSON.parse(html)["@graph"][0].name, "</script><script>alert(1)</script>");
});

test("country names read naturally in a sentence", () => {
  assert.equal(inSentence("US"), "the United States");
  assert.equal(inSentence("IN"), "India");
  assert.equal(inSentence(countryFromSlug("united-kingdom")!), "the United Kingdom");
});
