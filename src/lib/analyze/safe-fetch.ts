import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

const UA =
  "Mozilla/5.0 (compatible; ProgramDirectoryBot/1.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";

function isPrivateV4(ip: string) {
  const [a, b] = ip.split(".").map(Number);
  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 198 && (b === 18 || b === 19)) ||
    a >= 224
  );
}

function isPrivateIp(ip: string) {
  if (isIP(ip) === 4) return isPrivateV4(ip);
  const v6 = ip.toLowerCase();
  if (v6 === "::" || v6 === "::1") return true;
  if (v6.startsWith("fc") || v6.startsWith("fd") || v6.startsWith("fe80")) return true;
  const mapped = v6.match(/::ffff:(\d+\.\d+\.\d+\.\d+)$/);
  if (mapped) return isPrivateV4(mapped[1]);
  return false;
}

/** Rejects hosts that resolve to private, loopback or link-local addresses (SSRF guard). */
async function assertPublicHost(hostname: string) {
  if (hostname === "localhost" || hostname.endsWith(".localhost") || hostname.endsWith(".internal")) {
    throw new Error("blocked host");
  }
  if (isIP(hostname)) {
    if (isPrivateIp(hostname)) throw new Error("blocked host");
    return;
  }
  const addrs = await lookup(hostname, { all: true });
  if (!addrs.length || addrs.some((a) => isPrivateIp(a.address))) throw new Error("blocked host");
}

export interface FetchedPage {
  url: string;
  status: number;
  html: string;
}

/**
 * Fetches a public web page with SSRF protection, manual redirect checks,
 * a hard timeout and a response size cap.
 */
export async function safeFetchPage(
  input: string,
  { timeoutMs = 6000, maxBytes = 700_000, maxRedirects = 4 } = {},
): Promise<FetchedPage> {
  let url = new URL(input);
  const signal = AbortSignal.timeout(timeoutMs);

  for (let hop = 0; hop <= maxRedirects; hop++) {
    if (url.protocol !== "https:" && url.protocol !== "http:") throw new Error("bad protocol");
    if (url.port && !["80", "443"].includes(url.port)) throw new Error("blocked port");
    await assertPublicHost(url.hostname);

    const res = await fetch(url, {
      redirect: "manual",
      signal,
      headers: { "user-agent": UA, accept: "text/html,application/xhtml+xml" },
    });

    if (res.status >= 300 && res.status < 400) {
      const loc = res.headers.get("location");
      if (!loc) break;
      url = new URL(loc, url);
      continue;
    }

    const type = res.headers.get("content-type") ?? "";
    if (!type.includes("html") && !type.includes("text")) {
      return { url: url.toString(), status: res.status, html: "" };
    }

    const reader = res.body?.getReader();
    if (!reader) return { url: url.toString(), status: res.status, html: "" };
    const chunks: Uint8Array[] = [];
    let size = 0;
    while (size < maxBytes) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      size += value.byteLength;
    }
    reader.cancel().catch(() => {});
    const html = new TextDecoder().decode(Buffer.concat(chunks));
    return { url: url.toString(), status: res.status, html };
  }
  throw new Error("too many redirects");
}
