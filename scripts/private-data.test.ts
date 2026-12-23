import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";
import sealed from "../src/data/contacts.sealed.json";
import { contactFile, contactsKey, contactsUnlocked, openContacts } from "../src/lib/contact-vault";
import { CONTACT_FILES, hasPrivateFiles, readPrivate, sealContacts, splitListings } from "./contact-files";
import type { Program } from "../src/lib/types";

// This repository is public, so anything Git would commit can be read by everyone.
const committed = execFileSync("git", ["-c", "safe.directory=*", "ls-files", "-co", "--exclude-standard"], { encoding: "utf8", maxBuffer: 1 << 26 })
  .split(/\r?\n/)
  .filter((file) => file && existsSync(file));

test("no readable contact can be committed to the public repository", () => {
  assert.deepEqual(committed.filter((f) => /^private\/|^research\/(?:raw|sources)\/|(?:contact|pitch)-[\w-]+\.json$/.test(f)), []);
  const contact = /mailto:\w|["']tel:\+|[\w.+-]+@[\w-]+(?:\.[\w-]+)*\.[a-z]{2,}|linkedin\.com\/in\//i;
  const profile = /"url":\s*"https?:\/\/(?:www\.)?(?:x|twitter|calendly|cal)\.com\//i;
  for (const file of committed.filter((f) => /^(?:src\/data|research)\//.test(f))) {
    const text = readFileSync(file, "utf8");
    assert.doesNotMatch(text, contact, file);
    assert.doesNotMatch(text, profile, file);
  }
});

test("no contact from the sealed file appears anywhere in the repository", { skip: !contactsUnlocked && "needs CONTACTS_KEY" }, () => {
  const address = /[\w.+-]+@[\w-]+(?:\.[\w-]+)*\.[a-z]{2,}/gi;
  const paid = new Set(CONTACT_FILES.flatMap((name) => JSON.stringify(contactFile(name)).toLowerCase().match(address) ?? []));
  assert.ok(paid.size > 400);
  for (const file of committed)
    for (const found of readFileSync(file, "utf8").match(address) ?? []) assert.ok(!paid.has(found.toLowerCase()), file);
});

test("the contacts key is never written into a committed file", { skip: !process.env.CONTACTS_KEY && "needs CONTACTS_KEY" }, () => {
  for (const file of committed) assert.ok(!readFileSync(file).includes(process.env.CONTACTS_KEY!), file);
});

test("contacts only open with the right key, and any change to the file is caught", () => {
  const key = randomBytes(32);
  const box = sealContacts({ venture: { example: { source: "https://example.org" } } }, key);
  assert.deepEqual(openContacts(box, key), { venture: { example: { source: "https://example.org" } } });
  assert.throws(() => openContacts(box, randomBytes(32)), /does not match/);
  const data = Buffer.from(box.data, "base64");
  data[0] ^= 1;
  assert.throws(() => openContacts({ ...box, data: data.toString("base64") }, key), /does not match/);
  assert.throws(() => contactsKey("too-short"), /32-byte/);
  assert.throws(() => openContacts(sealed, key), /does not match/);
});

test("the sealed file holds the latest private copy", { skip: !(contactsUnlocked && hasPrivateFiles()) && "needs CONTACTS_KEY and private/contacts" }, () => {
  for (const name of CONTACT_FILES) assert.deepEqual(contactFile(name), readPrivate(name), name + ": run npm run contacts:seal");
});

test("research imports keep emails and profiles out of the public listing file", () => {
  const listing = {
    slug: "example", type: "venture",
    contacts: [
      { label: "Website", url: "https://example.org" },
      { label: "@example", url: "https://x.com/example" },
      { label: "hello@example.org", url: "mailto:hello@example.org" },
    ],
    requirements: ["Pitch deck", "Send it to hello@example.org"],
  } as unknown as Program;
  const { open, paid } = splitListings([listing]);
  assert.deepEqual(open[0].contacts, [{ label: "Website", url: "https://example.org" }]);
  assert.deepEqual(open[0].requirements, ["Pitch deck"]);
  assert.equal(paid.example.length, 3);
});
