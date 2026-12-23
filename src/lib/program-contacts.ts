import { contactFile } from "./contact-vault";
import type { ContactOptions, ContactPerson, PitchPartner, PitchRoute, Program } from "./types";
import { programId } from "./program-identity";

interface Reviewed {
  source: string;
  email?: string;
  emailSource?: string;
  purpose?: string;
  linkedin?: string;
  linkedinSource?: string;
  people?: ContactPerson[];
  phone?: string;
  phoneSource?: string;
  x?: string;
  xSource?: string;
  booking?: string;
  bookingSource?: string;
}

const found = contactFile<Reviewed>("directory");
const checked: Record<string, Reviewed> = {
  ...contactFile<Reviewed>("round4"),
  ...contactFile<Reviewed>("venture"),
  ...contactFile<Reviewed>("grants"),
  ...contactFile<Reviewed>("accelerators"),
};
// Entries checked by hand win. The directory fills what they leave empty.
const reviewed = new Map<string, Reviewed>(
  [...new Set([...Object.keys(found), ...Object.keys(checked)])].map((slug) => [slug, { ...found[slug], ...checked[slug] }]),
);

export type ContactTier = "free" | "monthly" | "lifetime";
export type ProgramContacts = {
  tier: ContactTier;
  pitch?: PitchRoute;
  partners?: PitchPartner[];
  inbox?: { email: string; purpose: string; source: string };
  linkedin?: { url: string; source: string };
  people?: ContactPerson[];
  direct?: { label: string; url: string; source: string }[];
};

export function contactTier(access: { lifetime: boolean; monthly: boolean }): ContactTier {
  return access.lifetime ? "lifetime" : access.monthly ? "monthly" : "free";
}

const social = /^https:\/\/(?:www\.)?(?:x|twitter)\.com\/[A-Za-z0-9_]{1,15}\/?$/i;
const mail = /^[^\s@?]+@[^\s@?]+\.[^\s@?]+$/;
const isDirect = (url: string) => /^(?:mailto:|tel:|https?:\/\/(?:www\.)?(?:x\.com|twitter\.com|calendly\.com|cal\.com)\/)/i.test(url.trim());

// A program inbox is for enquiries. Only reviewed pitch routes can populate a VC draft.
function channels(p: Program) {
  const entry = reviewed.get(p.slug) ?? reviewed.get(programId(p.slug));
  const x = entry?.x || p.contacts.find((c) => social.test(c.url))?.url;
  const direct: NonNullable<ProgramContacts["direct"]> = [];
  if (x && social.test(x))
    direct.push({ label: "X · @" + x.split("/")[3], url: x, source: entry?.xSource ?? (entry?.x ? entry.source : p.website) });
  if (entry?.phone)
    direct.push({ label: "Office · " + entry.phone, url: "tel:" + entry.phone.replace(/[^+\d]/g, ""), source: entry.phoneSource ?? entry.source });
  if (entry?.booking?.startsWith("https://"))
    direct.push({ label: "Book a call", url: entry.booking, source: entry.bookingSource ?? entry.source });
  const existing = p.contacts.find((c) => /^mailto:/i.test(c.url))?.url.slice(7);
  const email = entry?.email ?? existing;
  // A firm's general inbox is shown as exactly that, never as its pitch address.
  const inbox = email && mail.test(email) && (p.type !== "venture" || (entry?.email && email !== p.pitch?.email)) ? {
    email, purpose: entry?.purpose ?? "Program enquiries",
    source: entry?.email ? entry.emailSource ?? entry.source : p.sourceUrl || p.website,
  } : undefined;
  const linkedin = entry?.linkedin ? { url: entry.linkedin, source: entry.linkedinSource ?? entry.source } : undefined;
  const invited = new Set(p.pitchPartners?.map((person) => person.name.toLowerCase()));
  const people = (entry?.people ?? []).filter((person) => !invited.has(person.name.toLowerCase()));
  return { inbox, direct, linkedin, people };
}

export function contactOptions(p: Program): ContactOptions {
  const { inbox, direct, linkedin, people } = channels(p);
  const peopleEmails = people.filter((person) => person.email).length;
  const pitch = p.type === "venture" && Boolean(p.pitch?.email || p.pitchPartners?.length);
  return {
    email: Boolean(inbox || peopleEmails || pitch),
    purpose: inbox?.purpose,
    ...(pitch ? { pitch } : {}),
    x: direct.some((d) => social.test(d.url)),
    call: direct.some((d) => !social.test(d.url)),
    ...(linkedin ? { linkedin: true } : {}),
    ...(people.length ? { people: people.length, peopleEmails } : {}),
  };
}

export function contactsFor(p: Program, tier: ContactTier): ProgramContacts {
  if (tier === "free") return { tier };
  const { inbox, direct, linkedin, people } = channels(p);
  // Personal X profiles follow the same rule as official ones: Lifetime only.
  const shown = tier === "lifetime" ? people : people.map((person) => ({ ...person, x: undefined }));
  return {
    tier,
    ...(p.type === "venture" ? { pitch: p.pitch, partners: p.pitchPartners } : {}),
    ...(inbox ? { inbox } : {}),
    ...(linkedin ? { linkedin } : {}),
    ...(shown.length ? { people: shown } : {}),
    ...(tier === "lifetime" ? { direct } : {}),
  };
}

// Page props, including props passed to small client components, travel in the HTML.
export function programForViewer(p: Program, tier: ContactTier = "free"): Program {
  const paid = p.type === "venture" && tier !== "free";
  return {
    ...p,
    contactOptions: contactOptions(p),
    pitch: paid ? p.pitch : p.type === "venture" && p.pitch && !p.pitch.email ? { source: p.pitch.source } : undefined,
    pitchPartners: paid ? p.pitchPartners : undefined,
    contacts: p.contacts.filter((c) => !isDirect(c.url) && !c.label.includes("@")),
    applyUrl: isDirect(p.applyUrl) ? p.website : p.applyUrl,
  };
}
