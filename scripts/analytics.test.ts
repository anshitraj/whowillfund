import assert from "node:assert/strict";
import test from "node:test";
import { cleanEvent } from "../src/lib/analytics";
import { readConsent } from "../src/lib/consent";

test("analytics requires fresh permission when upgrading page-view-only consent", (t) => {
  let choice: string | null = null;
  Object.defineProperty(globalThis, "localStorage", { configurable: true, value: { getItem: () => choice } });
  t.after(() => { Reflect.deleteProperty(globalThis, "localStorage"); });
  assert.equal(readConsent(), null);
  choice = JSON.stringify({ v: 1, analytics: true });
  assert.equal(readConsent(), null);
  choice = JSON.stringify({ v: 1, analytics: false });
  assert.equal(readConsent()?.analytics, false);
  choice = JSON.stringify({ v: 2, analytics: true });
  assert.equal(readConsent()?.analytics, true);
});

test("PostHog receives the count and route without founder data or SDK entry properties", (t) => {
  const origin = "https://example.invalid";
  Object.defineProperty(globalThis, "window", { configurable: true, value: { location: new URL(origin) } });
  t.after(() => { Reflect.deleteProperty(globalThis, "window"); });
  const sent = cleanEvent({
    event: "matches_viewed", uuid: crypto.randomUUID(), timestamp: new Date(),
    properties: {
      $pathname: "/results?desc=private", $current_url: origin + "/results?desc=private",
      $initial_current_url: origin + "/results?d=private", $referrer: "private",
      $title: "private", $set: { email: "private" }, $set_once: { company: "private" },
      email: "private", answers: "private", match_count: 7, method: "manual",
    },
  });
  assert.equal(sent.properties.$current_url, origin + "/results");
  assert.equal(sent.properties.match_count, 7);
  assert.equal(sent.properties.$process_person_profile, false);
  assert.equal(sent.properties.$geoip_disable, true);
  assert.ok(!JSON.stringify(sent).includes("private"));
});
