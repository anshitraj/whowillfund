import type { MetadataRoute } from "next";
import { absoluteUrl } from "@/lib/seo";

const PRIVATE = ["/api/", "/dashboard", "/auto-apply", "/results"];

// Named so it is clear these are welcome. A crawler with its own group ignores "*",
// so the private paths are repeated.
const AI_AGENTS = [
  "OAI-SearchBot", "ChatGPT-User", "GPTBot",
  "Claude-SearchBot", "Claude-User", "ClaudeBot",
  "PerplexityBot", "Perplexity-User",
  "Google-Extended", "Applebot-Extended", "Meta-ExternalAgent", "CCBot",
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: "*", allow: "/", disallow: PRIVATE },
      { userAgent: AI_AGENTS, allow: "/", disallow: PRIVATE },
    ],
    sitemap: absoluteUrl("/sitemap.xml"),
  };
}
