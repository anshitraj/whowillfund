import test from "node:test";
import assert from "node:assert/strict";
import { MockLanguageModelV4 } from "ai/test";
import { applicationFormat, defaultFormat, outreachFormats, pitchGaps, renderPitch, type PitchCopy } from "../src/lib/pitch-formats";
import { applicationPrompt } from "../src/lib/application-prompt";
import { SEED_PROGRAMS } from "../src/data/programs";
import { contactsUnlocked } from "../src/lib/contact-vault";
import type { ProgramType } from "../src/lib/types";

const noPitch = Object.fromEntries(["intro", "tagline", "headline", "proof0", "proof1", "proof2", "built0", "built1", "built2",
  "background", "subjectCredential", "whyNow"].map((key) => [key, null as string | null]));
const result = {
  answers: { ...noPitch, ...Object.fromEntries(Array.from({ length: 10 }, (_, i) => ["answer" + i, i ? null : "Scheduling software"])) },
  fit: "Your work in scheduling software is why I’m writing.",
  missing: ["Dates"],
};
const model = new MockLanguageModelV4({
  doGenerate: {
    content: [{ type: "text", text: JSON.stringify(result) }],
    finishReason: { unified: "stop", raw: "stop" },
    usage: { inputTokens: { total: 1, noCache: 1, cacheRead: 0, cacheWrite: 0 },
      outputTokens: { total: 1, text: 1, reasoning: 0 } },
    warnings: [],
  },
});
require.cache[require.resolve("../src/lib/ai")] = {
  exports: { getModel: () => model }, loaded: true,
} as NodeJS.Module;

test("the eight outreach formats use only supplied facts and the selected recipient", { skip: !contactsUnlocked && "needs CONTACTS_KEY" }, async () => {
  const { CompanySchema } = await import("../src/lib/auto-apply");
  const company = CompanySchema.parse({ name: "Example", founderName: "Ada", oneLiner: "We schedule appointments.",
    traction: "200 bookings in May", growth: "10% monthly growth", round: "$120K",
    website: "https://example.org", deckUrl: "https://example.org/deck", credential: "Built prior scheduling tools" });
  const program = SEED_PROGRAMS.find(p => p.slug === "menlo-anthology-fund")!;
  const partner = program.pitchPartners![0];
  const extra = { sender: "Jay", role: "advisor", ask: "Can you introduce us?", month: "June", next: "July launch",
    original: "Re: Example", update: "25 new customers" };
  const examples = outreachFormats.map((_, i) => renderPitch(program, company, i + 1, "", partner, extra));
  assert.equal(examples.length, 8);
  for (const { body } of examples) {
    assert.ok(body.startsWith("Hi " + partner.name.split(" ")[0]));
    assert.doesNotMatch(body, /\[.*?\]|undefined|null|Mapistry|Talkdesk/);
  }
  assert.equal(defaultFormat(company), 1);
  assert.match(examples[0].body, /200 bookings in May/);
  assert.doesNotMatch(examples[0].body, /https:\/\/example.org\/deck/);
  assert.match(renderPitch(program, company, 1).body, /https:\/\/example.org\/deck/);
  assert.ok(examples[1].subject.startsWith("Built prior scheduling tools"));
  assert.ok(examples[1].body.startsWith("Hi " + partner.name.split(" ")[0] + ",\n\nI’m Ada, founder of Example. Built prior"));
  assert.equal(examples[2].body.split("\n").length, 4);
  assert.ok(examples[3].body.endsWith("Jay"));
  assert.ok(examples[4].body.includes(extra.ask));
  assert.equal(examples[5].subject, "");
  assert.equal(examples[6].subject, "Re: Example");
  assert.equal(renderPitch(program, company, 7).body, "");
  assert.ok(examples[7].body.includes(extra.next));
  const sparse = CompanySchema.parse({ name: "Example", oneLiner: "Scheduling software" });
  assert.equal(defaultFormat(sparse), 2);
  assert.doesNotMatch(renderPitch(program, sparse, 2).body, /\d+%|raising|\$|customers|undefined/);
});

test("program type fixes the application layout even when answers are missing", async () => {
  const { CompanySchema, draftApplication } = await import("../src/lib/auto-apply");
  const company = CompanySchema.parse({ name: "Example", founderName: "Ada", oneLiner: "We schedule appointments." });
  for (const [type, id, count] of [["accelerator", 9, 7], ["grant", 10, 10], ["fellowship", 11, 5], ["venture", 1, 5]] as [ProgramType, number, number][]) {
    const program = SEED_PROGRAMS.find(p => p.type === type)!;
    const layout = applicationFormat(type);
    assert.equal(layout.id, id);
    assert.equal(layout.fields.length, count);
    const draft = await draftApplication(program, company);
    assert.ok(draft.email?.body.includes("Ada"));
    assert.deepEqual(draft.answers.map(a => a.question), layout.fields);
    assert.equal(draft.answers[1].answer, "Not provided");
    const prompt = applicationPrompt(program, company, draft);
    assert.match(prompt, /for approval/);
    assert.match(prompt, /Never click Submit/);
    assert.ok(prompt.includes(company.oneLiner) && prompt.includes(program.applyUrl));
  }
});

test("claims the profile does not support are cut before a draft is returned", async () => {
  const { CompanySchema, draftApplication } = await import("../src/lib/auto-apply");
  const company = CompanySchema.parse({ name: "Example", oneLiner: "We schedule appointments.", round: "$120K" });
  const program = SEED_PROGRAMS.find((p) => p.type === "fellowship")!;
  const prompts: string[] = [];
  const original = model.doGenerate;
  const base = await model.doGenerate({ prompt: [] } as never);
  const reply = (money: string | null) => ({
    ...base,
    content: [{ type: "text" as const, text: JSON.stringify({
      answers: { ...noPitch, answer0: "We schedule appointments.", answer1: null, answer2: null, answer3: money, answer4: null }, fit: null, missing: [],
    }) }],
  });
  model.doGenerate = async (options) => {
    prompts.push(JSON.stringify(options.prompt));
    return reply(prompts.length === 1 ? "We have secured $120K." : null);
  };
  try {
    const draft = await draftApplication(program, company);
    assert.equal(prompts.length, 2);
    assert.match(prompts[0], /amountSoughtNotYetReceived/);
    assert.match(prompts[1], /We have secured/);
    assert.equal(draft.answers[0].answer, "We schedule appointments.");
    assert.equal(draft.answers[3].answer, "Not provided");
    assert.ok(draft.missing.at(-1)?.includes(draft.answers[3].question));
  } finally {
    model.doGenerate = original;
  }
});

test("a product without users gets the before-traction email, built from the checked facts", async () => {
  const { CompanySchema } = await import("../src/lib/auto-apply");
  const company = CompanySchema.parse({ name: "Example", founderName: "Ada", oneLiner: "Scheduling, matched to you.",
    founders: "Ada - Founder", traction: "600 clinics listed", round: "$120K", stage: "pre-seed" });
  const program = SEED_PROGRAMS.find((p) => p.type === "venture")!;
  const copy: PitchCopy = { intro: "We help clinics fill empty slots.", tagline: "Scheduling for clinics", headline: "600 clinics listed",
    background: "", whyNow: "", proof: [], built: ["Live at example.org with 600 clinics listed"] };
  assert.equal(defaultFormat(company, copy), 2);
  assert.equal(defaultFormat(company, { ...copy, proof: ["12 paying clinics"] }), 1);
  const { subject, body } = renderPitch(program, company, 2, "", undefined, {}, copy);
  assert.equal(subject, "Example -- Scheduling for clinics -- 600 clinics listed -- Pre-seed");
  assert.match(body, /I’m Ada, founder of Example\.\n\nWe help clinics fill empty slots\./);
  assert.match(body, /raising \$120K for our pre-seed round/);
  // A bare title is not a track record, with or without checked facts.
  for (const text of [body, renderPitch(program, company, 1).body]) assert.doesNotMatch(text, /Ada - Founder/);
  assert.ok(pitchGaps(company, copy).some((gap) => gap.includes("One real result")));
  // Grant and fellowship teams are not asked for a pitch meeting or told about a round.
  const grant = renderPitch({ ...program, type: "grant" }, company, 2, "", undefined, {}, copy).body;
  assert.match(grant, /one-page summary/);
  assert.doesNotMatch(grant, /raising|10 minutes/);
});

test("checked pre-traction drafts lead with the credential and keep dates separate from demand", async () => {
  const { CompanySchema, draftApplication } = await import("../src/lib/auto-apply");
  const company = CompanySchema.parse({
    name: "Bakery Tools", founderName: "Ada", credential: "I owned a bakery for eight years.",
    oneLiner: "We help bakeries order ingredients.", milestones: "Released the order planner in May.",
    availability: "Tuesday or Wednesday, 1 pm GMT",
  });
  const original = model.doGenerate;
  const base = await model.doGenerate({ prompt: [] } as never);
  const answers = { ...result.answers, answer0: company.oneLiner, intro: company.oneLiner, background: company.credential,
    subjectCredential: "Former bakery owner", tagline: "ordering tools for bakeries", built0: company.milestones };
  model.doGenerate = async () => ({
    ...base, content: [{ type: "text", text: JSON.stringify({ answers, fit: null, missing: [] }) }],
  });
  try {
    const program = SEED_PROGRAMS.find((p) => p.type === "venture")!;
    const draft = await draftApplication(program, company);
    assert.equal(draft.format, 2);
    assert.equal(draft.email?.subject, "Former bakery owner building ordering tools for bakeries");
    assert.match(draft.email!.body, /I owned a bakery for eight years/);
    assert.match(draft.email!.body, /Released the order planner in May/);
    assert.match(draft.email!.body, /10 minutes.+Tuesday or Wednesday/);
    assert.doesNotMatch(draft.email!.body, /traction|paying customers|20 minutes/i);
    assert.deepEqual(renderPitch(program, company, 2, "", undefined, {}, draft.pitch), draft.email);
  } finally {
    model.doGenerate = original;
  }
});

test("YC and speedrun share the accelerator outline but keep their own guidance and supported answers", async () => {
  const { CompanySchema, draftApplication } = await import("../src/lib/auto-apply");
  const company = CompanySchema.parse({
    name: "Daybook", oneLiner: "Scheduling software for clinics", round: "$120K",
    traction: "In May, 20 clinics paid $50 each for a month. $1,000 MRR.",
  });
  const original = model.doGenerate;
  const base = await model.doGenerate({ prompt: [] } as never);
  const prompts: string[] = [];
  let supplemental: Record<string, string> = {};
  model.doGenerate = async (options) => {
    prompts.push(JSON.stringify(options.prompt));
    return { ...base, content: [{ type: "text", text: JSON.stringify({
      answers: { ...result.answers, answer0: company.oneLiner, answer2: company.traction,
        headline: "$12,000 ARR", proof0: "$12,000 annual recurring revenue", proof1: "$1,000 MRR in May", ...supplemental },
      fit: null, missing: [],
    }) }] };
  };
  try {
    for (const slug of ["y-combinator", "a16z-speedrun"]) {
      const program = SEED_PROGRAMS.find((p) => p.slug === slug)!;
      const yc = slug === "y-combinator";
      supplemental = yc ? { answer7: "We charge $50 per clinic per month." } : { answer8: "We are raising $120K." };
      const draft = await draftApplication(program, company);
      const prompt = applicationPrompt(program, company, draft);
      for (const text of [prompts.at(-2)!, prompt]) {
        assert.match(text, yc ? /50-character description/ : /how the founders have worked together/);
        assert.match(text, /MRR versus ARR/);
      }
      assert.match(prompts.at(-1)!, /Omit any annualization/);
      assert.equal(draft.answers.length, 8);
      assert.equal(draft.answers.at(-1)?.question, yc ? "How do you make money?" : "Current fundraising round");
      assert.ok(draft.answers.every((a) => a.question !== "Funding history" && !a.question.includes("last applied")));
      assert.match(prompt, /Never click Submit/);
      assert.match(prompt, /\$1,000 MRR/);
      assert.doesNotMatch(JSON.stringify(draft), /12,000|ARR|annual recurring revenue/);
      assert.match(draft.email!.body, /\$1,000 MRR in May/);
    }
  } finally {
    model.doGenerate = original;
  }
});
