import assert from "node:assert/strict";
import test from "node:test";
import { MockLanguageModelV4 } from "ai/test";
import { isPitchVideoUrl } from "../src/lib/pitch-video";

test("pitch video accepts HTTPS file and recording links on supported hosts only", () => {
  for (const url of [
    "https://drive.google.com/file/d/abc-123/view?usp=sharing",
    "https://drive.google.com/open?id=abc_123",
    "https://youtu.be/abc-123",
    "https://www.youtube.com/watch?v=abc-123",
    "https://www.loom.com/share/abc-123",
  ])
    assert.ok(isPitchVideoUrl(url), url);
  for (const url of [
    "http://drive.google.com/file/d/abc",
    "https://drive.google.com/drive/folders/abc",
    "https://drive.google.com.example.com/file/d/abc",
    "https://user@loom.com/share/abc",
    "https://www.youtube.com/watch",
    "https://example.org/share/abc",
  ])
    assert.equal(isPitchVideoUrl(url), false, url);
});

test("PDF import checks sign-in, bytes and rate limits before extraction and returns only reviewable fields", async () => {
  const output = {
    name: "Example",
    website: "https://www.example.com/demo",
    oneLiner: "Example software",
    founders: null,
    team: "Mia, engineer",
    round: "$120k",
    stage: "seed",
    sectors: ["ai"],
    traction: null,
    useOfFunds: null,
    links: ["https://example.com/demo", "https://example.com/demo?private=1"],
  };
  const model = new MockLanguageModelV4({
    doGenerate: {
      content: [{ type: "text", text: JSON.stringify(output) }],
      finishReason: { unified: "stop", raw: "stop" },
      usage: {
        inputTokens: { total: 1, noCache: 1, cacheRead: 0, cacheWrite: 0 },
        outputTokens: { total: 1, text: 1, reasoning: 0 },
      },
      warnings: [],
    },
  });

  // tsx runs this test file in a fresh CommonJS process. Stub both external services before loading the route.
  let email = "";
  const auth = async () => (email ? { user: { email } } : null);
  require.cache[require.resolve("../src/auth")] = { exports: { auth }, loaded: true } as NodeJS.Module;
  require.cache[require.resolve("../src/lib/ai")] = {
    exports: { getModel: () => model },
    loaded: true,
  } as NodeJS.Module;
  const { POST } = await import("../src/app/api/auto-apply/deck/route");
  const send = (body = "%PDF-1.7\nmock\n%%EOF", type = "application/pdf") =>
    POST(
      new Request("http://localhost/api/auto-apply/deck", { method: "POST", headers: { "content-type": type }, body }),
    );
  assert.equal((await send()).status, 401);
  email = "founder@example.com";
  assert.equal((await send("not a PDF", "text/plain")).status, 415);
  assert.equal((await send("not a PDF")).status, 400);
  assert.equal((await send("x".repeat(4 * 1024 * 1024 + 1))).status, 413);
  assert.equal(model.doGenerateCalls.length, 0);
  const response = await send();
  assert.equal(response.status, 200);
  assert.match(response.headers.get("cache-control") ?? "", /no-store/);
  assert.deepEqual(await response.json(), {
    patch: { name: "Example", website: "example.com", oneLiner: "Example software",
      team: "Mia, engineer", round: "$120k", stage: "seed", sectors: ["ai"], links: "https://example.com/demo" },
  });
  assert.equal((await send()).status, 429);
  assert.equal(model.doGenerateCalls.length, 1);
});
