/**
 * Social discovery sources. Exa covers the open web; X and Reddit go through
 * their official APIs because search indexes don't cover them well.
 */

export interface SocialHit {
  url: string;
  title: string;
  text: string;
  published?: string;
}

const UA = "web:whowillfund-crawler:1.0 (funding program discovery)";

/* ───────────── Reddit ───────────── */

let redditToken: { value: string; until: number } | null = null;

async function getRedditToken() {
  const id = process.env.REDDIT_CLIENT_ID;
  const secret = process.env.REDDIT_CLIENT_SECRET;
  if (!id || !secret) return null;
  if (redditToken && redditToken.until > Date.now()) return redditToken.value;
  const res = await fetch("https://www.reddit.com/api/v1/access_token", {
    method: "POST",
    headers: {
      authorization: `Basic ${Buffer.from(`${id}:${secret}`).toString("base64")}`,
      "content-type": "application/x-www-form-urlencoded",
      "user-agent": UA,
    },
    body: "grant_type=client_credentials",
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`reddit auth ${res.status}`);
  const data = (await res.json()) as { access_token: string; expires_in: number };
  redditToken = { value: data.access_token, until: Date.now() + (data.expires_in - 60) * 1000 };
  return data.access_token;
}

interface RedditPost {
  data: {
    title: string;
    selftext: string;
    permalink: string;
    url: string;
    created_utc: number;
    is_self: boolean;
    over_18: boolean;
  };
}

/** Recent Reddit posts. Uses OAuth when REDDIT_CLIENT_ID/SECRET are set, else the public JSON endpoint. */
export async function searchReddit(q: string, limit = 15): Promise<SocialHit[]> {
  const token = await getRedditToken().catch(() => null);
  const base = token ? "https://oauth.reddit.com" : "https://www.reddit.com";
  const url = `${base}/search${token ? "" : ".json"}?q=${encodeURIComponent(q)}&sort=new&t=month&limit=${limit}&type=link`;
  const res = await fetch(url, {
    headers: { "user-agent": UA, ...(token ? { authorization: `Bearer ${token}` } : {}) },
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`reddit search ${res.status}`);
  const data = (await res.json()) as { data?: { children?: RedditPost[] } };
  return (data.data?.children ?? [])
    .filter((c) => !c.data.over_18)
    .map(({ data: p }) => ({
      url: `https://www.reddit.com${p.permalink}`,
      title: p.title,
      text: [p.title, p.selftext, p.is_self ? "" : `Link: ${p.url}`].filter(Boolean).join("\n\n").slice(0, 6000),
      published: new Date(p.created_utc * 1000).toISOString(),
    }));
}

/* ───────────── X (Twitter) ───────────── */

interface XResponse {
  data?: {
    id: string;
    text: string;
    created_at?: string;
    author_id?: string;
    entities?: { urls?: { expanded_url?: string; unwound_url?: string }[] };
  }[];
  includes?: { users?: { id: string; username: string }[] };
}

/** Recent posts via X API v2 (needs X_BEARER_TOKEN on a plan with recent search). */
export async function searchX(q: string, limit = 25): Promise<SocialHit[]> {
  const token = process.env.X_BEARER_TOKEN;
  if (!token) return [];
  const query = `${q} -is:retweet -is:reply lang:en has:links`;
  const params = new URLSearchParams({
    query,
    max_results: String(Math.min(100, Math.max(10, limit))),
    "tweet.fields": "created_at,entities,author_id",
    expansions: "author_id",
    "user.fields": "username",
  });
  const res = await fetch(`https://api.x.com/2/tweets/search/recent?${params}`, {
    headers: { authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`x search ${res.status}`);
  const data = (await res.json()) as XResponse;
  const users = new Map((data.includes?.users ?? []).map((u) => [u.id, u.username]));
  return (data.data ?? []).map((t) => {
    const handle = users.get(t.author_id ?? "") ?? "i";
    const links = (t.entities?.urls ?? []).map((u) => u.unwound_url ?? u.expanded_url).filter(Boolean);
    return {
      url: `https://x.com/${handle}/status/${t.id}`,
      title: `@${handle} on X`,
      text: `${t.text}\n\nLinks: ${links.join(" ")}`,
      published: t.created_at,
    };
  });
}
