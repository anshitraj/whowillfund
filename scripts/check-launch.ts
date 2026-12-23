import { config } from "dotenv";
import { getSql } from "../src/lib/db";
import { checkoutReady } from "../src/lib/billing";
import { PACKS } from "../src/lib/credit-packs";

config({ path: [".env.local", ".env"], quiet: true });

function check(label: string, ok: boolean, message: string) {
  console.log(`[${ok ? "OK" : "OPEN"}] ${label} · ${message}`);
  if (!ok) process.exitCode = 1;
}

async function main() {
  const env = process.env;
  const origin = URL.parse(env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000");
  const hosted = origin?.protocol === "https:" && !["localhost", "127.0.0.1", "[::1]"].includes(origin.hostname);
  check("Public site", hosted, hosted ? "HTTPS origin configured" : "Choose an HTTPS origin");
  const google = !!(env.GOOGLE_CLIENT_ID?.trim() && env.GOOGLE_CLIENT_SECRET?.trim());
  check("Google sign-in", google, google ? "Client ID and secret present" : "Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET");
  const mail = !!(env.RESEND_API_KEY?.trim() && env.EMAIL_FROM?.trim());
  check("Resend", mail, mail ? "Check that the sender is verified" : "Set RESEND_API_KEY and EMAIL_FROM");
  const { hasAI } = await import("../src/lib/ai");
  const ai = hasAI();
  check("AI", ai, ai ? "Provider configured" : "Set up a model for drafts");
  const analytics = env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN?.startsWith("phc_") ?? false;
  check("PostHog", analytics, analytics ? "Project token configured" : "Set the public project token before building");
  for (const pack of PACKS) {
    const ready = checkoutReady(pack);
    const live = env.DODO_PAYMENTS_ENVIRONMENT === "live_mode";
    check(pack.name, ready && live, !ready ? "Checkout unavailable" : live ? "Live settings present" : "Test mode only");
  }
  const sql = getSql();
  if (!sql) return check("Database", false, "Set DATABASE_URL and run db:migrate");
  const [row] = await sql`
    select count(*)::int as runs, max(finished_at) as latest,
      coalesce(max(finished_at) > now() - interval '13 hours', false) as recent,
      (select count(*) from support_requests where resolved_at is null) as tickets,
      (select count(*) from programs where not published) as pending,
      (select count(*) from applications) as drafts,
      (select count(*) from users) as people
    from crawl_runs where finished_at is not null`;
  check("Database", true, `${row.drafts} drafts · ${row.people} accounts · ${row.tickets} open support requests`);
  check("Catalog refresh", row.recent, `${row.runs} completed runs · last ${row.latest?.toISOString() ?? "never"} · ${row.pending} pending review`);
  console.log("Verify Google, email code and passkey sign-in, checkout, webhook delivery, analytics and scheduled runs on the deployed site.");
}

main().catch(() => {
  console.error("Launch checks could not finish. Check database access and run npm run db:migrate.");
  process.exitCode = 1;
});
