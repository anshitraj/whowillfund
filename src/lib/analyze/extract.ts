export interface SiteSignals {
  companyContext?: string;
  title: string;
  description: string;
  headings: string[];
  text: string;
  links: string[];
  hasPricing: boolean;
  hasCareers: boolean;
  hasDocs: boolean;
  hasWaitlist: boolean;
  hasCustomers: boolean;
  hasLogin: boolean;
  githubUrl: string | null;
  xHandle: string | null;
  copyrightYear: number | null;
  backedBy: string[];
  fundingMentions: string[];
}

const decode = (s: string) =>
  s
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&#x27;|&apos;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)));

function meta(html: string, key: string) {
  const re = new RegExp(
    `<meta[^>]+(?:name|property)=["']${key}["'][^>]*content=["']([^"']*)["']|<meta[^>]+content=["']([^"']*)["'][^>]*(?:name|property)=["']${key}["']`,
    "i",
  );
  const m = html.match(re);
  return decode((m?.[1] ?? m?.[2] ?? "").trim());
}

const INVESTORS = [
  "Y Combinator",
  "a16z",
  "Andreessen Horowitz",
  "Sequoia",
  "Accel",
  "Lightspeed",
  "Index Ventures",
  "Greylock",
  "Benchmark",
  "First Round",
  "Founders Fund",
  "General Catalyst",
  "Kleiner Perkins",
  "Khosla",
  "Techstars",
  "Antler",
  "Paradigm",
  "Multicoin",
  "Peak XV",
  "Blume",
  "Elevation",
  "Coinbase Ventures",
  "SV Angel",
  "Initialized",
  "500 Global",
  "Speedinvest",
  "Seedcamp",
];

export function extractSignals(html: string, maxTextLength = 9000): SiteSignals {
  const title = decode((html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? "").trim()).slice(0, 200);
  const description = (meta(html, "description") || meta(html, "og:description")).slice(0, 400);

  const body = html
    // The fetch byte limit can end inside a large style, SVG or script.
    // Never send the unfinished block to the model as company copy.
    .replace(/<(script|style|noscript|svg)\b[\s\S]*?(?:<\/\1\s*>|$)/gi, " ");

  const headings = [...body.matchAll(/<h[1-3][^>]*>([\s\S]*?)<\/h[1-3]>/gi)]
    .map((m) => decode(m[1].replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim())
    .filter((h) => h.length > 2 && h.length < 160)
    .slice(0, 20);

  const text = decode(body.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim().slice(0, maxTextLength);

  const links = [...html.matchAll(/href=["']([^"'#]+)["']/gi)].map((m) => m[1]).slice(0, 400);
  const linkBlob = links.join(" ").toLowerCase();
  const lower = text.toLowerCase();

  const github = links.find((l) => /github\.com\/[\w-]+/i.test(l)) ?? null;
  const xLink = links.find((l) => /(?:twitter|x)\.com\/(?!intent|share|home)[\w]+/i.test(l));
  const xHandle = xLink?.match(/(?:twitter|x)\.com\/([\w]+)/i)?.[1] ?? null;

  const years = [...text.matchAll(/(?:©|copyright)\s*(?:\d{4}\s*[-–]\s*)?(\d{4})/gi)].map((m) => Number(m[1]));
  const backedBy = INVESTORS.filter((inv) => new RegExp(`\\b${inv.replace(/\s+/g, "\\s+")}\\b`, "i").test(text));
  const fundingMentions = [
    ...lower.matchAll(/(?:raised|raises|funding|round)[^.]{0,60}?\$\s?\d+(?:\.\d+)?\s?(?:m|million|k|b|billion)/g),
    ...lower.matchAll(/\b(pre-seed|seed round|series [a-e])\b/g),
  ]
    .map((m) => m[0].slice(0, 80))
    .slice(0, 5);

  return {
    title,
    description,
    headings,
    text,
    links,
    hasPricing: /\/pricing|\/plans/.test(linkBlob) || /\bpricing\b|per month|\/mo\b|per seat/.test(lower),
    hasCareers: /\/careers|\/jobs|ashbyhq|greenhouse\.io|lever\.co|workable/.test(linkBlob) || /we['’]re hiring|join our team|open roles/.test(lower),
    hasDocs: /\/docs|docs\.|\/developers|\/api/.test(linkBlob),
    hasWaitlist: /waitlist|wait list|early access|coming soon|join the beta|request access|notify me/.test(lower),
    hasCustomers: /trusted by|used by|customers|case stud|testimonials|loved by|teams at/.test(lower),
    hasLogin: /\/login|\/signin|\/sign-in|app\.|dashboard/.test(linkBlob) || /\blog ?in\b|sign in/.test(lower),
    githubUrl: github,
    xHandle,
    copyrightYear: years.length ? Math.min(...years) : null,
    backedBy,
    fundingMentions,
  };
}
