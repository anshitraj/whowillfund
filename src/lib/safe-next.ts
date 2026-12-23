/** Only ever sends people to a page on this site after sign-in. */
export function safeNext(value: unknown) {
  const next = Array.isArray(value) ? value[0] : value;
  if (typeof next !== "string" || !next.startsWith("/") || next.startsWith("//") || next.includes("\\") || next.length > 1000) return "/dashboard";
  const base = "https://site.invalid";
  const url = URL.parse(next, base);
  return url?.origin === base ? url.pathname + url.search + url.hash : "/dashboard";
}
