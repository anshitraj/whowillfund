import assert from "node:assert/strict";
import test from "node:test";
import { readJson } from "../src/lib/read-json";

test("API replies parse, and web pages in their place become a clear message", async () => {
  assert.deepEqual(await readJson(Response.json({ error: "Sign in." }, { status: 401 })), { error: "Sign in." });
  const page = (headers = {}) => new Response("<!DOCTYPE html>", { status: 403, headers });
  await assert.rejects(readJson(page({ "x-vercel-mitigated": "challenge" })), /new tab/);
  await assert.rejects(readJson(page()), /Wait a minute/);
});
