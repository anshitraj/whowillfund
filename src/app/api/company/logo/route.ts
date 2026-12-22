import { auth } from "@/auth";
import { normalizeDomain } from "@/lib/analyze/domain";
import { safeFetchPage } from "@/lib/analyze/safe-fetch";
import { rateLimit } from "@/lib/rate-limit";

export async function GET(request: Request) {
  const email = (await auth())?.user.email;
  if (!email) return new Response(null, { status: 401 });
  const domain = normalizeDomain(new URL(request.url).searchParams.get("domain") ?? "");
  if (!domain || !rateLimit(`company-icon:${email}`, 30).ok) return Response.json({ icons: [] });
  const icons = new Set<string>();
  try {
    const { html, url } = await safeFetchPage(`https://${domain}`, { timeoutMs: 4500, maxBytes: 250_000 });
    // Only render icons hosted by the submitted website. Never inject its HTML.
    const tags = html.match(/<link\b[^>]{1,1500}>/gi) ?? [];
    for (const tag of tags.filter((t) => /\brel=["'][^"']*\bicon\b/i.test(t)).sort(
      (a, b) => Number(/apple-touch-icon/i.test(b)) - Number(/apple-touch-icon/i.test(a)),
    )) {
      const href = tag.match(/\bhref=["']([^"']+)["']/i)?.[1];
      if (!href || !URL.canParse(href, url)) continue;
      const icon = new URL(href, url);
      if (icon.protocol === "https:" && normalizeDomain(icon.hostname) === domain &&
          !icon.port && !icon.username && !icon.password) icons.add(icon.href);
      if (icons.size === 3) break;
    }
    if (normalizeDomain(url) === domain) icons.add(new URL("/favicon.ico", url).href);
  } catch { /* The monogram remains available even if the site cannot be reached. */ }
  return Response.json({ icons: [...icons] }, { headers: { "Cache-Control": "private, max-age=3600" } });
}
