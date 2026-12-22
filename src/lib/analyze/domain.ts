/** Normalizes user input like "https://www.Acme.ai/pricing" → "acme.ai". Returns null if invalid. */
export function normalizeDomain(input: string): string | null {
  let s = input.trim().toLowerCase();
  if (!s) return null;
  s = s.replace(/^[a-z]+:\/\//, "").replace(/^www\./, "");
  s = s.split(/[/?#\s]/)[0].replace(/:\d+$/, "").replace(/\.$/, "");
  if (s.length > 253) return null;
  if (!/^(?=.{1,253}$)(?!-)([a-z0-9-]{1,63}(?<!-)\.)+[a-z][a-z0-9-]{1,62}$/.test(s)) return null;
  return s;
}

/** Registrable domain guess for RDAP (handles common 2-level public suffixes). */
export function registrableDomain(domain: string): string {
  const parts = domain.split(".");
  // Country-code second levels: example.co.uk, example.org.il, example.go.jp …
  const twoLevel = /^(co|com|org|net|ac|gov|edu|or|ne|go|gob|gouv|govt|nic|mil)\.[a-z]{2}$/;
  const lastTwo = parts.slice(-2).join(".");
  if (twoLevel.test(lastTwo) && parts.length >= 3) return parts.slice(-3).join(".");
  return lastTwo;
}
