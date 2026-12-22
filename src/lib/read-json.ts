/**
 * Parses an API reply. Vercel's bot check and platform errors answer with a web page instead of JSON,
 * so turn those into a message that says what to do. A new tab passes the check without losing form input.
 */
export async function readJson(res: Response) {
  if (res.headers.get("x-vercel-mitigated") === "challenge")
    throw new Error("Our host needs a quick browser check. Open whowillfund.me in a new tab, then try again here.");
  try {
    return await res.json();
  } catch {
    throw new Error("The server didn’t respond properly. Wait a minute, then try again.");
  }
}
