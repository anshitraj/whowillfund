/** Replaces the ebook's pages: npx tsx scripts/playbook.ts research/playbook (1.webp, 2.webp… and meta.json) */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { neon } from "@neondatabase/serverless";
import { config } from "dotenv";
import type { PageLink } from "../src/lib/playbook";
config({ path: ".env.local", quiet: true });

async function main() {
  const folder = process.argv[2];
  if (!folder) throw new Error("Pass the folder that holds the pages.");
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not set (.env.local)");
  const sql = neon(process.env.DATABASE_URL);
  const meta: { page: number; links: PageLink[]; text: string }[] = JSON.parse(readFileSync(join(folder, "meta.json"), "utf8"));
  const pages = meta.map((p) => ({ ...p, image: readFileSync(join(folder, `${p.page}.webp`)).toString("base64") }));
  for (const p of pages) {
    await sql`insert into playbook_pages (page, image, links, content)
      values (${p.page}, decode(${p.image}, 'base64'), ${JSON.stringify(p.links)}::jsonb, ${p.text})
      on conflict (page) do update set image = excluded.image, links = excluded.links, content = excluded.content`;
  }
  await sql`delete from playbook_pages where page > ${pages.length}`;
  console.log(`Saved ${pages.length} pages.`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
