import { createCipheriv, randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
import { SEAL, type ContactFile, type Sealed } from "../src/lib/contact-vault";
import type { Contact, Program } from "../src/lib/types";

const ROOT = join(__dirname, "..");
/** Readable copies. Git ignores this folder. */
export const PRIVATE_DIR = join(ROOT, "private", "contacts");
export const SEALED_FILE = join(ROOT, "src", "data", "contacts.sealed.json");
export const CONTACT_FILES: ContactFile[] = [
  "venture", "grants", "accelerators", "round4", "directory", "pitch-routes", "pitch-partners", "listings",
];

const path = (name: ContactFile) => join(PRIVATE_DIR, name + ".json");
export const hasPrivateFiles = () => CONTACT_FILES.every((name) => existsSync(path(name)));
export const readPrivate = (name: ContactFile): Record<string, unknown> => JSON.parse(readFileSync(path(name), "utf8"));
export function writePrivate(name: ContactFile, value: unknown) {
  mkdirSync(PRIVATE_DIR, { recursive: true });
  writeFileSync(path(name), JSON.stringify(value, null, 2) + "\n");
}

export function sealContacts(files: Record<string, unknown>, key: Buffer): Sealed {
  const iv = randomBytes(12);
  const cipher = createCipheriv(SEAL.cipher, key, iv, { authTagLength: 16 });
  cipher.setAAD(Buffer.from(SEAL.label));
  const data = Buffer.concat([cipher.update(gzipSync(JSON.stringify(files), { level: 9 })), cipher.final()]);
  return { v: 1, iv: iv.toString("base64"), tag: cipher.getAuthTag().toString("base64"), data: data.toString("base64") };
}

const address = /[\w.+-]+@[\w.-]+\.[a-z]{2,}/i;
export const isPaidContact = (c: Contact) =>
  /^(?:mailto:|tel:|https?:\/\/(?:www\.)?(?:x\.com|twitter\.com|calendly\.com|cal\.com)\/)/i.test(c.url.trim()) || c.label.includes("@");

/** Splits listings into the public part and the contacts that belong in the sealed file. */
export function splitListings(programs: Program[]) {
  const paid: Record<string, Contact[]> = {};
  const open = programs.map((p) => {
    if (p.contacts.some(isPaidContact)) paid[p.slug] = p.contacts;
    return {
      ...p,
      contacts: p.contacts.filter((c) => !isPaidContact(c)),
      // Pitch addresses belong in pitch-routes, after a person has reviewed them.
      requirements: p.type === "venture" ? p.requirements.filter((r) => !address.test(r)) : p.requirements,
    };
  });
  return { open, paid };
}
