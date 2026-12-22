/**
 * Second-pass quality review for auto-discovered programs (research/raw/exa-sweep.json).
 * The smart model rates each program with its world knowledge: how well known it is,
 * whether it is real funding (not credits / angel clubs / listings), and whether the
 * website is the program's own. Writes the kept set back and logs the rest.
 *
 * Usage: npm run review:sweep [-- --file exa-sweep --min-fame 4]
 */
import { config } from "dotenv";
config({ path: ".env.local" });
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { generateText, Output } from "ai";
import { z } from "zod";

const argv = (name: string, fallback: string) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 ? process.argv[i + 1] : fallback;
};

const Verdicts = z.object({
  verdicts: z.array(
    z.object({
      i: z.number().describe("Index of the program in the list"),
      fame: z
        .number()
        .describe(
          "1 = unknown, 2 = niche/local, 3 = known in its niche or city, 4 = well known in its region or sector, 5 = household name among founders",
        ),
      realFunding: z.boolean().describe("True only if it gives money (grant, prize, stipend, investment). False for credits/perks-only, angel clubs/syndicates, consultancies, events, listings"),
      officialSite: z.boolean().describe("True if the website is the program's or organisation's own site, not a news article, directory or listing"),
      note: z.string().describe("Max 12 words: why"),
    }),
  ),
});

type Row = { slug: string; name: string; org: string; type: string; website: string; summary: string; regions: string[]; notability: string };

async function main() {
  const file = argv("file", "exa-sweep");
  const minFame = Number(argv("min-fame", "4"));
  const path = join(__dirname, "..", "research", "raw", `${file}.json`);
  const rows = JSON.parse(readFileSync(path, "utf8")) as Row[];
  const { getModel } = await import("../src/lib/ai");
  const model = getModel("smart");
  if (!model) throw new Error("No AI model configured");

  const tier = (r: Row) => (/^official host/.test(r.notability) ? "official" : /^Run by an organisation/.test(r.notability) ? "trusted" : "corroborated");
  const batches: Row[][] = [];
  for (let i = 0; i < rows.length; i += 25) batches.push(rows.slice(i, i + 25));

  const keep: Row[] = [];
  const log: string[] = [];
  const queue = batches.map((b, n) => ({ b, n }));
  await Promise.all(
    Array.from({ length: 4 }, async () => {
      while (queue.length) {
        const { b, n } = queue.shift()!;
        const list = b
          .map((r, i) => `${i}. ${r.name} — ${r.org} [${r.type}, ${r.regions.join("/")}] ${r.website}\n   ${r.summary.slice(0, 220)}`)
          .join("\n");
        try {
          const { output } = await generateText({
            model,
            output: Output.object({ schema: Verdicts }),
            system:
              "You review a startup-funding directory that must only list programs founders have heard of. Be strict and honest: rate fame from your own knowledge of the startup ecosystem, not from the description's claims. Unknown or very new = 1–2.",
            prompt: `Rate every program below. Return one verdict per index.\n\n${list}`,
            maxRetries: 2,
          });
          for (const v of output.verdicts) {
            const r = b[v.i];
            if (!r) continue;
            const t = tier(r);
            const ok = v.realFunding && v.officialSite && (t === "corroborated" ? v.fame >= minFame : v.fame >= 2);
            if (ok) keep.push(r);
            log.push(`${ok ? "KEEP" : "DROP"} fame=${v.fame} funding=${v.realFunding} official=${v.officialSite} [${t}] ${r.name} — ${v.note}`);
          }
        } catch (e) {
          log.push(`batch ${n} failed: ${(e as Error).message.slice(0, 120)} — dropped ${b.length}`);
        }
        console.log(`…batch ${n + 1}/${batches.length}, kept ${keep.length}`);
      }
    }),
  );

  writeFileSync(path, `${JSON.stringify(keep, null, 2)}\n`);
  writeFileSync(join(__dirname, "..", "research", `${file}-review-log.txt`), `${log.sort().join("\n")}\n`);
  console.log(`kept ${keep.length} of ${rows.length} → ${path}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
