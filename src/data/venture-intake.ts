import type { PitchPartner, PitchRoute, Program } from "@/lib/types";
import { programId } from "@/lib/program-identity";
import routes from "./pitch-routes.json";
import partners from "./pitch-partners.json";

// The public contact list may also contain press, careers or LP addresses.
// Only this reviewed list can supply a recipient for startup fundraising.
const intake = new Map<string, PitchRoute>(Object.entries(routes));
const directory = new Map<string, PitchPartner[]>(Object.entries(partners));

export function withPitchRoute(program: Program): Program {
  if (program.type !== "venture") return program;
  const pitch = intake.get(program.slug);
  const contacts = program.contacts.filter((c) => !/^mailto:/i.test(c.url.trim()));
  if (pitch?.email) contacts.push({ label: pitch.email, url: "mailto:" + pitch.email });

  // Imported requirements sometimes repeat an office inbox or an example address.
  // Keep submission guidance in the reviewed contact section only.
  const requirements = program.requirements.filter((r) =>
    r !== "Warm introduction preferred; cold pitches read" &&
    !/[\w.+-]+@[\w.-]+\.[a-z]{2,}/i.test(r) &&
    !(pitch?.email && /contact (?:page|form)/i.test(r))
  );
  const hasDirectLink = program.applyUrl.replace(/\/$/, "") !== program.website.replace(/\/$/, "");
  const applyUrl = pitch && !pitch.email && !hasDirectLink ? pitch.source : program.applyUrl;
  return { ...program, pitch, pitchPartners: directory.get(programId(program.slug)), contacts, requirements, applyUrl };
}
