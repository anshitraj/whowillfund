import assert from "node:assert/strict";
import test from "node:test";
import { getSql } from "../src/lib/db";
import { PLAYBOOK, playbookPages } from "../src/lib/playbook";
import { localPostgres } from "./test-postgres";

let account = "";
require.cache[require.resolve("../src/auth")] = {
  exports: { auth: async () => (account ? { user: { email: account } } : null) }, loaded: true,
} as NodeJS.Module;

test("ebook pages open only inside the reader, for signed-in users", async (t) => {
  t.after(await localPostgres());
  const image = Buffer.from("RIFF-test-page");
  await getSql()!`insert into playbook_pages (page, image, links, content)
    values (1, decode(${image.toString("base64")}, 'base64'), ${JSON.stringify([[3, 1, 2, 3, 4]])}::jsonb, 'Cover')`;
  const { GET } = await import("../src/app/api/playbook/[page]/route");
  const open = (page: string, dest?: string) => GET(
    new Request("http://localhost:3000/api/playbook/" + page, { headers: dest ? { "sec-fetch-dest": dest } : {} }),
    { params: Promise.resolve({ page }) },
  );

  assert.equal((await open("1", "image")).status, 401);
  account = "reader@example.invalid";
  assert.equal((await open("1", "document")).status, 403);
  for (const missing of ["2", "0", "-1", "1.5", "x"]) assert.equal((await open(missing, "image")).status, 404);
  const page = await open("1", "image");
  assert.equal(page.status, 200);
  assert.match(page.headers.get("cache-control")!, /^private/);
  assert.deepEqual(Buffer.from(await page.arrayBuffer()), image);
  assert.deepEqual(await playbookPages(), [{ page: 1, links: [[3, 1, 2, 3, 4]], text: "Cover" }]);
});

test("ebook chapters point to real pages in order", () => {
  const starts = PLAYBOOK.chapters.map(([, page]) => page);
  assert.deepEqual(starts, [...new Set(starts)].sort((a, b) => a - b));
  assert.ok(starts.every((page) => page > 1 && page <= PLAYBOOK.pages));
});
