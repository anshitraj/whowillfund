import type { Company } from "./auto-apply";
import { STAGE_LABEL, type Program, type ProgramType, type PitchPartner } from "./types";

// Section 4 of the founder-supplied pitch guide. Only these layouts are offered.
// Blank optional facts disappear, never turn into invented evidence.
export const outreachFormats = [
  "VC pitch with traction", "Before traction", "Four-line email", "Forwardable introduction",
  "Angel investor", "LinkedIn or X message", "One follow-up", "Monthly update",
] as const;

// Editorial guidance from the application examples. The live form determines the actual questions.
export function acceleratorGuidance(slug?: string) {
  switch (slug) {
    case "y-combinator":
      return "For YC, use a product category and a specific customer in the 50-character description. For a revenue question, use stated prices and volumes. For a reapplication, describe what changed since the previous application only if the founder supplied that history.";
    case "a16z-speedrun":
      return "For a16z speedrun, lead the team answer with who built what and how the founders have worked together. Separate repeat usage and paying customers from shipping speed. Explain what the team learned that changed a product decision when there is evidence.";
    default:
      return "";
  }
}

/** Additional answers from the guide appear only for founders who provided the evidence. */
export function optionalAnswers(slug: string): [question: string, guide: string][] {
  switch (slug) {
    case "y-combinator":
      return [
        ["How do you make money?", "State the pricing model if supplied. Use the stated price and volume for a bottom-up calculation only when they cover the same period."],
        ["What changed since you last applied?", "Only if a previous YC application is explicitly mentioned. Show the specific change and dated evidence of progress."],
      ];
    case "a16z-speedrun":
      return [
        ["Funding history", "Only amounts actually received, with the dates and sources when stated. Exclude the target round."],
        ["Current fundraising round", "The stated amount being sought and what the founders would spend it on. Omit without a stated raise."],
      ];
    default:
      return [];
  }
}

/** Each field pairs the question shown to the founder with what a strong answer contains, from the same guide. */
export function applicationFormat(type: ProgramType) {
  const layout = (id: number, title: string, rows: [string, string][]) =>
    ({ id, title, fields: rows.map(([field]) => field), guide: rows.map(([, tip]) => tip) });
  switch (type) {
    case "accelerator": return layout(9, "Accelerator application", [
      ["50-character description", "What it does and for whom, in 50 characters or fewer. No company name."],
      ["What are you making?", "Start with the concrete job a customer does with the product. Add the prior workaround and its cost if supplied, then the hardest thing already built or secured."],
      ["Traction", "Lead with dated evidence of demand. Show a change from one value to another over a stated period when possible. Distinguish paying customers, pilots and waitlists. With no demand data, describe only shipped work and dates."],
      ["Why this idea and team?", "What each founder personally built or learned from the problem, including customer interviews or prior work if stated."],
      ["Insight others miss", "A specific observation from the founders and the decision it led to. Ease of use alone is not an insight."],
      ["Competitors", "Name the alternatives and the specific obstacle to serving these customers, only when the founders supplied it."],
      ["Biggest risk", "One candid risk, then what the company is doing about it if stated."],
    ]);
    case "grant": return layout(10, "Grant proposal", [
      ["Project name", "The name only."],
      ["One-line summary", "What it is and who uses it, in one sentence."],
      ["Why this matters to the funder", "Use the funder's own stated priorities and vocabulary, tied to one concrete part of the project."],
      ["Work completed", "Shipped work with dates and links."],
      ["Measured impact", "Dated results: who did what because of this work."],
      ["Comparable projects", "Two or three names and how this differs."],
      ["Milestones", "One line per period, each with a deliverable someone can check."],
      ["Budget", "One line per cost, adding up to the amount asked."],
      ["Sustainability", "Other funding or revenue after this grant."],
      ["Contact at the funder", "Only a person the founder named."],
    ]);
    case "fellowship": return layout(11, "Fellowship application", [
      ["The idea in a tweet", "Who, what and why it should exist, in under 280 characters."],
      ["Founder story", "First person. What the founder did and built, in order, showing persistence. Not a list of titles."],
      ["Why now?", "What changed that makes this possible today."],
      ["Money already in and what this buys", "One modest, specific line."],
      ["Sustainability", "How the work continues after the money ends."],
    ]);
    case "venture": return layout(1, "Investor pitch", [
      ["What we do", "One plain sentence: what it does, for whom."],
      ["Company progress", "Hard facts with dates, strongest first: paying customers, pilots, users, then shipped product."],
      ["Team", "Who is building it and what each person has built or done before."],
      ["Why this investor?", "One specific link between the investor's stated focus and this company."],
      ["Round and use of funds", "Amount being raised, then what it pays for."],
    ]);
  }
}

/** Email building blocks written once per draft, so every format reuses the same checked facts. */
export type PitchCopy = {
  intro: string; tagline: string; headline: string; background: string; whyNow: string;
  subjectCredential?: string;
  proof: string[]; built: string[];
};

// Investor guide order: results from real users first. A live product alone is not traction.
export function defaultFormat(c: Company, copy?: PitchCopy) {
  if (copy) return copy.proof.length ? 1 : 2;
  return c.traction.trim() || c.growth || c.customers ? 1 : 2;
}

/** What the founder could add to make the email stronger, as plain requests. */
export function pitchGaps(c: Company, copy: PitchCopy) {
  return [
    !copy.proof.length && "One real result with its month: sign-ups, weekly users, pilots or revenue. Small numbers are fine.",
    !copy.background && "One thing you built or did before this, ideally with a number.",
    (!c.region || c.region === "global") && "Where your company is based and registered. Many programs only fund certain countries.",
    !c.round && "How much you’re raising, or the amount you want from this program.",
    !c.deckUrl && "A link to your deck that anyone can open.",
    !c.availability && "Two times you’re free for a call, with your time zone.",
  ].filter((gap) => gap !== false);
}

const join = (xs: (string | undefined | false)[], separator = "\n\n") => xs.filter(Boolean).join(separator);
const sentence = (s = "") => s.trim() && (/[.!?]$/.test(s.trim()) ? s.trim() : s.trim() + ".");
const first = (s = "") => s.split("\n").map((x) => x.trim().replace(/^[-•]\s*/, "")).find(Boolean) || "";
const short = (s: string, n: number) => s.length <= n ? s : s.slice(0, n).replace(/\s+\S*$/, "") + "…";
const bullet = (lines: string[]) => [...new Set(lines.filter(Boolean))].slice(0, 4).map((s) => "- " + s).join("\n");

// "Ada - Founder" says nothing the signature does not.
const onlyTitle = (s: string) => /^[^\d.]{0,60}?[\s,(–—:-]+(co-?)?founder\b[\s&,/)and]*(ceo|cto|coo)?[\s).]*$/i.test(s);

export type OutreachExtras = { sender?: string; role?: string; update?: string; ask?: string; next?: string; month?: string; original?: string };

export function renderPitch(
  program: Pick<Program, "name" | "org" | "type">, c: Company, format: number,
  fit = "", partner?: PitchPartner, extra: OutreachExtras = {}, copy?: PitchCopy,
) {
  const recipient = partner?.name.split(" ")[0] || (program.org || program.name) + " team";
  const hi = "Hi " + recipient;
  const name = c.founderName || c.name;
  const sign = join([name, c.website], " · ");
  const stage = STAGE_LABEL[c.stage as keyof typeof STAGE_LABEL] ?? "";
  const product = sentence(copy?.intro || c.oneLiner);
  const results = copy ? [...copy.proof, ...copy.built] : [first(c.traction), first(c.growth), first(c.customers)].filter(Boolean);
  const metric = results[0] || "";
  const second = copy ? copy.proof[1] || "" : first(c.growth);
  const track = copy ? copy.background : [first(c.credential), first(c.founders)].find((s) => s && !onlyTitle(s)) || "";
  const done = copy ? copy.built : [metric, ...(c.milestones || "").split("\n").map(first)];
  const facts = bullet([...results.slice(0, 3), track]);
  const focus = partner?.focus.replace(/^[A-Z](?=[a-z])/, (letter) => letter.toLowerCase()) ?? "";
  const why = partner
    ? sentence("I’m reaching out because of your interest in " +
        (/^(Central|France|European|Indian|Australian)/.test(partner.focus) ? partner.focus : focus))
    : sentence(fit);
  const investor = program.type === "venture" || program.type === "accelerator";
  const raise = c.round && investor ? sentence("We’re raising " + c.round +
    (["pre-seed", "seed", "series-a"].includes(c.stage) && !/seed|series/i.test(c.round) ? " for our " + stage.replace(/seed/i, "seed").replace("Pre", "pre") + " round" : "")) : "";
  const ask = !investor ? "Does this fit what you fund? I can send a one-page summary if useful." : c.availability ? "Do you have 20 minutes during either of these windows? " + c.availability : "Worth a 20-minute call?";
  const deck = c.deckUrl && (partner ? "I’m happy to share the deck if useful." : "Deck is here if useful: " + c.deckUrl);
  const signature = join([name, join(["Founder, " + c.name, c.website], " · ")], "\n");
  const what = copy?.tagline || short(c.oneLiner.replace(/[.!?]$/, ""), 48);
  const greeting = hi + ",";
  // Whole first sentence only, so a subject never ends partway through a second fact.
  const headline = copy?.headline || short(metric.split(/(?<=[.!?])\s/)[0].replace(/[.!?]$/, ""), 55);
  const summary = join([c.name, headline, stage], " -- ");
  let subject = summary;
  let body: string;
  switch (format) {
    case 1:
      subject = join([c.name, what, headline, stage], " -- ");
      body = join([greeting, join([c.founderName && `I’m ${name}, founder of ${c.name}.`, product], " "),
        facts && "Where we are:\n" + facts, why, join([raise, deck], " "), ask, signature]);
      break;
    case 2: {
      // The before-traction template leads with a founder credential, including in AI drafts.
      const credential = copy ? copy.subjectCredential : short(track, 58);
      subject = credential && track ? credential + " building " + (copy?.tagline || c.name) : join([c.name, what, headline, stage], " -- ");
      body = join([greeting,
        join([c.founderName && `I’m ${name}, founder of ${c.name}.`, sentence(track)], " "),
        join([product, sentence(copy ? copy.whyNow : c.whyNow)], " "),
        done.some(Boolean) && "What’s done so far:\n" + bullet(done.filter(Boolean).slice(0, 3)),
        why, join([raise, deck], " "),
        !investor ? ask : join([`Would you have 10 minutes to discuss ${c.name}?`, c.availability], " "), signature]);
      break;
    }
    case 3:
      body = join([join([hi + " — I’m building " + c.name + ".", product, sentence(metric), second !== metric && sentence(second)], " "),
        join([why, raise], " "), "Worth a 20-minute call?", sign], "\n");
      break;
    case 4:
      subject = join(["Meeting with " + c.name, c.availability], " — ");
      body = join([greeting, join([extra.role && `I work with ${c.name} as ${extra.role}.`,
        `I think ${name} would be a great person for you to meet.`, product.replace(/^We\b/, "They").replace(/^Our\b/, "Their"),
        c.round && sentence("They’re raising " + c.round)], " "),
        facts && "A few facts about the team and product:\n" + facts,
        `Would you be open to meeting ${name}${c.availability ? " during " + c.availability : ""}? I’m happy to coordinate.`,
        join(["Thanks,", extra.sender], "\n")]);
      break;
    case 5:
      subject = extra.ask || c.name + " — " + what;
      body = join([greeting, why, `I’m ${name}, building ${c.name}. ${product}`,
        facts && "A few things about us:\n" + bullet([track, ...results, first(c.milestones)].filter(Boolean).slice(0, 3)), extra.ask || join([raise, ask], " "), name]);
      break;
    case 6:
      subject = "";
      body = join([hi + " —", why, "I’m building " + c.name + ".",
        product, sentence(metric), "Is this on thesis enough for a short call?", c.availability && "I’m free " + c.availability], " ");
      break;
    case 7:
      subject = "Re: " + (extra.original || summary).replace(/^Re:\s*/i, "");
      body = extra.update?.trim() ? join([hi + " — quick update since my last note: " + sentence(extra.update),
        "Still happy to share more if it’s of interest.", name]) : "";
      break;
    case 8:
      subject = join([c.name, (extra.month || "Monthly") + " update"], " — ") + (headline ? ": " + headline : "");
      body = join([greeting, "Short update since we last spoke:\n" + bullet([extra.update || "", extra.next || ""]),
        extra.ask && "One thing you could help with: " + sentence(extra.ask) + " No pressure either way.", name]);
      break;
    default: throw new Error("Unknown outreach format");
  }
  return { subject: subject.replace(/[\r\n]+/g, " ").slice(0, 500), body };
}
