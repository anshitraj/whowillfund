import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { createVertex } from "@ai-sdk/google-vertex";
import type { LanguageModel } from "ai";

/**
 * Resolves the model to use, in order:
 * 1. Gemini API key (GEMINI_API_KEY)
 * 2. Vertex AI (GOOGLE_VERTEX_PROJECT) — auth via Application Default Credentials
 *    locally (`gcloud auth application-default login`), or GOOGLE_CLIENT_EMAIL +
 *    GOOGLE_PRIVATE_KEY (service account) on Vercel.
 * 3. Vercel AI Gateway (AI_GATEWAY_API_KEY or OIDC on Vercel).
 * Returns null when no AI is configured — callers degrade to heuristics.
 */
export function getModel(kind: "fast" | "smart" = "fast"): LanguageModel | null {
  const fast = process.env.GEMINI_FAST_MODEL ?? "gemini-3.5-flash-lite";
  const smart = process.env.GEMINI_MODEL ?? "gemini-3.5-flash";
  const id = kind === "fast" ? fast : smart;

  const key = process.env.GEMINI_API_KEY || process.env.GOOGLE_GENERATIVE_AI_API_KEY;
  if (key) return createGoogleGenerativeAI({ apiKey: key })(id);

  const project = process.env.GOOGLE_VERTEX_PROJECT;
  if (project) {
    const email = process.env.GOOGLE_CLIENT_EMAIL;
    const privateKey = process.env.GOOGLE_PRIVATE_KEY?.replace(/\\n/g, "\n");
    const vertex = createVertex({
      project,
      // Gemini 3.x is served from the global endpoint.
      location: process.env.GOOGLE_VERTEX_LOCATION ?? "global",
      ...(email && privateKey ? { googleAuthOptions: { credentials: { client_email: email, private_key: privateKey } } } : {}),
    });
    return vertex(id);
  }

  if (process.env.AI_GATEWAY_API_KEY || process.env.VERCEL_OIDC_TOKEN) return `google/${id}`;
  return null;
}

export const hasAI = () => getModel() !== null;
