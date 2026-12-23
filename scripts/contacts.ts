/**
 * Paid contacts are encrypted in this public repository.
 *
 *   npm run contacts:open   write readable copies to private/contacts (ignored by git)
 *   npm run contacts:seal   encrypt them again into src/data/contacts.sealed.json
 *
 * Both need CONTACTS_KEY in .env.local.
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { isDeepStrictEqual } from "node:util";

async function main() {
  // Taken out first, so a new key can seal a file that an old key locked.
  const value = process.env.CONTACTS_KEY;
  delete process.env.CONTACTS_KEY;
  const { contactsKey, openContacts } = await import("../src/lib/contact-vault");
  const { CONTACT_FILES, PRIVATE_DIR, SEALED_FILE, hasPrivateFiles, readPrivate, sealContacts, writePrivate } = await import("./contact-files");
  if (!value) throw new Error("Add CONTACTS_KEY to .env.local first.");
  const key = contactsKey(value);
  const saved = () => openContacts(JSON.parse(readFileSync(SEALED_FILE, "utf8")), key);

  if (process.argv[2] === "seal") {
    if (!hasPrivateFiles()) throw new Error("private/contacts is incomplete. Run npm run contacts:open first.");
    const files = Object.fromEntries(CONTACT_FILES.map((name) => [name, readPrivate(name)]));
    let same = false;
    try {
      same = isDeepStrictEqual(saved(), files);
    } catch {
      // First seal, or a new key.
    }
    if (same) return console.log("Already sealed. Nothing changed.");
    writeFileSync(SEALED_FILE, JSON.stringify(sealContacts(files, key)) + "\n");
    return console.log("Sealed " + CONTACT_FILES.length + " files into src/data/contacts.sealed.json.");
  }
  if (process.argv[2] === "open") {
    const files = saved();
    const edited = CONTACT_FILES.filter((name) => existsSync(PRIVATE_DIR + "/" + name + ".json") && !isDeepStrictEqual(readPrivate(name), files[name]));
    if (edited.length && !process.argv.includes("--overwrite"))
      throw new Error("Unsealed edits in " + edited.join(", ") + ". Seal them, or add -- --overwrite to discard them.");
    for (const name of CONTACT_FILES) writePrivate(name, files[name] ?? {});
    return console.log("Opened " + CONTACT_FILES.length + " files in private/contacts. Do not copy them into tracked folders.");
  }
  throw new Error("Use contacts:open or contacts:seal.");
}

main().catch((error: Error) => {
  console.error(error.message);
  process.exit(1);
});
