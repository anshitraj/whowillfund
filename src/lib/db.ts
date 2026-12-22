import { neon, type NeonQueryFunction } from "@neondatabase/serverless";

let client: NeonQueryFunction<false, false> | null = null;

/** Returns a Neon SQL client, or null when DATABASE_URL is not configured. */
export function getSql() {
  const url = process.env.DATABASE_URL;
  if (!url) return null;
  client ??= neon(url);
  return client;
}

export const hasDatabase = () => Boolean(process.env.DATABASE_URL);
