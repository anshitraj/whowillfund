import type { Company } from "./auto-apply";
import { STAGE_LABEL, type Program, type ProgramType, type PitchPartner } from "./types";

// Section 4 of the founder-supplied pitch guide. Only these layouts are offered.
// Blank optional facts disappear, never turn into invented evidence.
export const outreachFormats = [
  "VC pitch with traction", "Before traction", "Four-line email", "Forwardable introduction",
  "Angel investor", "LinkedIn or X message", "One follow-up", "Monthly update",
] as const;

export function applicationFormat(type: ProgramType) {
  switch (type) {
    case "accelerator": return { id: 9, title: "Accelerator application", fields: [
      "50-character description", "What are you making?", "Traction", "Why this idea and team?",
      "Insight others miss", "Competitors", "Biggest risk",
    ] };
    case "grant": return { id: 10, title: "Grant proposal", fields: [
      "Project name", "One-line summary", "Why this matters to the funder", "Work completed", "Measured impact",
      "Comparable projects", "Milestones", "Budget", "Sustainability", "Contact at the funder",
    ] };
    case "fellowship": return { id: 11, title: "Fellowship application", fields: [
      "The idea in a tweet", "Founder story", "Why now?", "Money already in and what this buys", "Sustainability",
    ] };
    case "venture": return { id: 1, title: "Investor pitch", fields: [
      "What we do", "Company progress", "Team", "Why this investor?", "Round and use of funds",
    ] };
  }
}

export function defaultFormat(c: Company) {
  return c.traction.trim() || c.growth || c.customers ? 1 : 2;
}

const join = (xs: (string | undefined | false)[], separator = "\n\n") => xs.filter(Boolean).join(separator);
const sentence = (s = "") => s.trim() && (/[.!?]$/.test(s.trim()) ? s.trim() : s.trim() + ".");
const first = (s = "") => s.split("\n").map((x) => x.trim().replace(/^[-•]\s*/, "")).find(Boolean) || "";
const short = (s: string, n: number) => s.length <= n ? s : s.slice(0, n).replace(/\s+\S*$/, "") + "…";
const bullet = (lines: string[]) => [...new Set(lines.filter(Boolean))].slice(0, 4).map((s) => "- " + s).join("\n");

export type OutreachExtras = { sender?: string; role?: string; update?: string; ask?: string; next?: string; month?: string; original?: string };

export function renderPitch(
  program: Pick<Program, "name" | "org" | "type">, c: Company, format: number,
  fit = "", partner?: PitchPartner, extra: OutreachExtras = {},
) {
  const recipient = partner?.name.split(" ")[0] || (program.org || program.name) + " team";
  const hi = "Hi " + recipient;
  const name = c.founderName || c.name;
  const sign = join([name, c.website], " · ");
  const stage = STAGE_LABEL[c.stage as keyof typeof STAGE_LABEL] ?? "";
  const product = sentence(c.oneLiner);
  const metric = first(c.traction) || first(c.customers) || first(c.growth);
  const track = first(c.credential) || first(c.founders);
  const facts = bullet([metric, first(c.growth), first(c.customers), track]);
  const focus = partner?.focus.replace(/^[A-Z](?=[a-z])/, (letter) => letter.toLowerCase()) ?? "";
  const why = partner
    ? sentence("I’m reaching out because of your interest in " +
        (/^(Central|France|European|Indian|Australian)/.test(partner.focus) ? partner.focus : focus))
    : sentence(fit);
  const raise = c.round && program.type === "venture" ? sentence("We’re raising " + c.round +
    (["pre-seed", "seed", "series-a"].includes(c.stage) && !/seed|series/i.test(c.round) ? " for our " + stage + " round" : "")) : "";
  const ask = c.availability ? "Do you have 20 minutes during either of these windows? " + c.availability : "Worth a 20-minute call?";
  const summary = join([c.name, short(metric, 65), stage], " -- ");
  const greeting = hi + ",";
  // Whole first sentence only, so a subject never ends partway through a second fact.
  const headline = metric.split(/(?<=[.!?])\s/)[0].replace(/[.!?]$/, "");
  let subject = summary;
  let body: string;
  switch (format) {
    case 1:
      subject = join([c.name, short(c.oneLiner.replace(/[.!?]$/, ""), 48), short(headline, 55), stage], " -- ");
      body = join([greeting, join([c.founderName && `I’m ${name}, founder of ${c.name}.`, product], " "),
        facts && "Where we are:\n" + facts, why, join([raise, c.deckUrl && (!partner ? "Deck is here if useful: " + c.deckUrl : "I’m happy to share the deck if useful.")], " "),
        ask, join([name, join(["Founder, " + c.name, c.website], " · ")], "\n")]);
      break;
    case 2:
      subject = track ? short(track, 58) + " building " + c.name : join([c.name, short(c.oneLiner, 65)], " — ");
      body = join([greeting, join([c.founderName && "I’m " + name + ".", track && "Our background: " + sentence(track)], " "),
        join(["Now I’m building " + c.name + ": " + product, sentence(c.whyNow)], " "),
        (c.milestones || metric) && "Milestones:\n" + bullet([metric, ...(c.milestones || "").split("\n").map(first)].filter(Boolean).slice(0, 2)),
        why, "I’d need 10 minutes of your time to show you why it’s worth a deeper look. Tell me what works and I’ll fit your schedule.", name]);
      break;
    case 3:
      body = join([join([hi + " — " + c.name + ": " + product, sentence(metric), metric !== first(c.growth) && sentence(c.growth)], " "),
        join([why, raise], " "), "Worth a 20-minute call?", sign], "\n");
      break;
    case 4:
      subject = join(["Meeting with " + c.name, c.availability], " — ");
      body = join([greeting, join([extra.role && `I work with ${c.name} as ${extra.role}.`,
        `I think ${name} would be a great person for you to meet.`, product.replace(/^We\b/, "They").replace(/^Our\b/, "Their"),
        c.round && sentence("They’re raising " + c.round)], " "),
        facts && "Summary of their traction:\n" + facts,
        `Would you be open to meeting ${name}${c.availability ? " during " + c.availability : ""}? I’m happy to coordinate.`,
        join(["Thanks,", extra.sender], "\n")]);
      break;
    case 5:
      subject = extra.ask || c.name + " — " + short(c.oneLiner, 65);
      body = join([greeting, why, `I’m ${name}, building ${c.name}. ${product}`,
        facts && "A few things about us:\n" + bullet([track, first(c.milestones), metric, first(c.customers)]).split("\n").slice(0, 3).join("\n"), extra.ask || join([raise, ask], " "), name]);
      break;
    case 6:
      subject = "";
      body = join([hi + " —", why, "I’m building " + c.name + ".",
        product, sentence(metric), "Is this on thesis enough for a short call?", c.availability && "I’m free " + c.availability], " ");
      break;
    case 7:
      subject = "Re: " + (extra.original || summary).replace(/^Re:\s*/i, "");
      body = join([hi + " — quick update since my last note: " + sentence(extra.update),
        "Still happy to share more if it’s of interest.", name]);
      break;
    case 8:
      subject = join([c.name, (extra.month || "Monthly") + " update"], " — ") + (metric ? ": " + short(metric, 65) : "");
      body = join([greeting, "Short update since we last spoke:\n" + bullet([extra.update || "", first(c.customers), extra.next || ""]),
        extra.ask && "One thing you could help with: " + sentence(extra.ask) + " No pressure either way.", name]);
      break;
    default: throw new Error("Unknown outreach format");
  }
  return { subject: subject.replace(/[\r\n]+/g, " ").slice(0, 500), body };
}
