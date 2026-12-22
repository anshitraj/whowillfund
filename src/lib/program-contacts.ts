import ventureContacts from "@/data/contact-venture.json";
import grantContacts from "@/data/contact-grants.json";
import acceleratorContacts from "@/data/contact-accelerators.json";
import round4Contacts from "@/data/contact-round4.json";
import type { ContactOptions, PitchPartner, PitchRoute, Program } from "./types";
import { programId } from "./program-identity";

interface Reviewed {
  source: string;
  email?: string;
  purpose?: string;
  phone?: string;
  phoneSource?: string;
  x?: string;
  xSource?: string;
  booking?: string;
  bookingSource?: string;
}

const reviewed = new Map<string, Reviewed>(Object.entries({
  ...round4Contacts, ...ventureContacts, ...grantContacts, ...acceleratorContacts,
}));

export type ContactTier = "free" | "monthly" | "lifetime";
export type ProgramContacts = {
  tier: ContactTier;
  pitch?: PitchRoute;
  partners?: PitchPartner[];
  inbox?: { email: string; purpose: string; source: string };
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
  const inbox = p.type !== "venture" && email && mail.test(email) ? {
    email, purpose: entry?.purpose ?? "Program enquiries", source: entry?.email ? entry.source : p.sourceUrl || p.website,
  } : undefined;
  return { inbox, direct };
}

export function contactOptions(p: Program): ContactOptions {
  const { inbox, direct } = channels(p);
  return {
    email: Boolean(inbox || (p.type === "venture" && (p.pitch?.email || p.pitchPartners?.length))),
    purpose: inbox?.purpose,
    x: direct.some((d) => social.test(d.url)),
    call: direct.some((d) => !social.test(d.url)),
  };
}

export function contactsFor(p: Program, tier: ContactTier): ProgramContacts {
  if (tier === "free") return { tier };
  const { inbox, direct } = channels(p);
  return {
    tier,
    ...(p.type === "venture" ? { pitch: p.pitch, partners: p.pitchPartners } : { inbox }),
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
