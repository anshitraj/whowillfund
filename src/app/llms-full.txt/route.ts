import { getAllPrograms } from "@/lib/programs";
import { absoluteUrl, programFacts } from "@/lib/seo";
import { SITE } from "@/lib/site";
import { PROGRAM_TYPES, TYPE_PLURAL } from "@/lib/types";

const oneLine = (s: string) => s.replace(/\s+/g, " ").trim();

/** The whole index as plain text, one program per line. */
export async function GET() {
  const programs = await getAllPrograms();
  const text = [
    `# ${SITE.name}: all ${programs.length} programs`,
    "> Confirm amounts, eligibility and deadlines on each official page before applying.",
    ...PROGRAM_TYPES.map((type) =>
      `## ${TYPE_PLURAL[type]}\n\n` +
      programs.filter((p) => p.type === type).map((p) =>
        `- [${oneLine(p.name)}](${absoluteUrl(`/p/${p.slug}`)}): ${oneLine(p.summary)} ${oneLine(programFacts(p))} Official page: ${p.applyUrl} (checked ${p.lastVerified})`,
      ).join("\n"),
    ),
  ].join("\n\n");
  return new Response(text + "\n", { headers: { "content-type": "text/plain; charset=utf-8" } });
}
