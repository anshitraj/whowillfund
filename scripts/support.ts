import { config } from "dotenv";
import { z } from "zod";
import { getSql } from "../src/lib/db";

config({ path: ".env.local", quiet: true });

async function main() {
  const sql = getSql();
  if (!sql) throw new Error("Database unavailable");
  const [action, id] = process.argv.slice(2);
  if (action === "resolve" && z.uuid().safeParse(id).success) {
    const rows = await sql`update support_requests set resolved_at=now() where id=${id} and resolved_at is null returning id`;
    console.log(rows.length ? "Request resolved." : "No matching open request.");
  } else if (!action) {
    const rows = await sql`select id, created_at, topic, email, message from support_requests
      where resolved_at is null order by created_at limit 100`;
    for (const row of rows) console.log(JSON.stringify(row));
    if (!rows.length) console.log("No open requests.");
  } else console.log("Use npm run support or npm run support -- resolve <id>");
}

main().catch(() => { console.error("Could not access the support inbox."); process.exitCode = 1; });
