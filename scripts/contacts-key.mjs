// Tests get this one key only, so they can never reach the live database, email or payments.
import { existsSync, readFileSync } from "node:fs";

if (!process.env.CONTACTS_KEY && existsSync(".env.local")) {
  const key = readFileSync(".env.local", "utf8").match(/^CONTACTS_KEY=["']?([\w-]+)/m)?.[1];
  if (key) process.env.CONTACTS_KEY = key;
}
