import { createDecipheriv } from "node:crypto";
import { gunzipSync } from "node:zlib";
import sealed from "@/data/contacts.sealed.json";
import type { Contact, Program } from "./types";

/**
 * Contacts are what a paid plan unlocks, and this repository is public. They are
 * committed only as contacts.sealed.json, encrypted with CONTACTS_KEY.
 * Edit them with `npm run contacts:open` and `npm run contacts:seal`.
 */
export type ContactFile =
  | "venture" | "grants" | "accelerators" | "round4" | "directory" | "pitch-routes" | "pitch-partners" | "listings";
type Files = Partial<Record<ContactFile, Record<string, unknown>>>;
export type Sealed = { v: number; iv: string; tag: string; data: string };

export const SEAL = { cipher: "aes-256-gcm", label: "whowillfund-contacts-v1" } as const;

export function contactsKey(value: string): Buffer {
  const key = Buffer.from(value.trim(), "base64url");
  if (key.length !== 32) throw new Error("CONTACTS_KEY must be the 32-byte key from .env.local.");
  return key;
}

export function openContacts(box: Sealed, key: Buffer): Files {
  const decipher = createDecipheriv(SEAL.cipher, key, Buffer.from(box.iv, "base64"), { authTagLength: 16 });
  decipher.setAAD(Buffer.from(SEAL.label));
  decipher.setAuthTag(Buffer.from(box.tag, "base64"));
  let packed: Buffer;
  try {
    packed = Buffer.concat([decipher.update(Buffer.from(box.data, "base64")), decipher.final()]);
  } catch {
    throw new Error("CONTACTS_KEY does not match src/data/contacts.sealed.json.");
  }
  return JSON.parse(gunzipSync(packed).toString("utf8"));
}

function load(): Files | undefined {
  const value = process.env.CONTACTS_KEY;
  if (value) return openContacts(sealed, contactsKey(value));
  // Paying customers must never meet an empty contact list, so a live deployment stops here.
  if (process.env.VERCEL_ENV === "production") throw new Error("CONTACTS_KEY is missing. Add it to the Vercel project before deploying.");
  return undefined;
}

const files = load();

/** False for contributors, who can run everything else without the key. */
export const contactsUnlocked = files !== undefined;

export function contactFile<T>(name: ContactFile): Record<string, T> {
  return (files?.[name] ?? {}) as Record<string, T>;
}

const listings = contactFile<Contact[]>("listings");

/** Puts back the emails and profiles that were taken out of the public listing files. */
export function withListedContacts(program: Program): Program {
  const contacts = Object.hasOwn(listings, program.slug) ? listings[program.slug] : undefined;
  return contacts ? { ...program, contacts } : program;
}
