import { FREE_MONTHLY, LIFETIME, MONTHLY } from "@/lib/credit-packs";
import { Reveal } from "./reveal";

export const FAQS: { q: string; a: string }[] = [
  {
    q: "Is it really free?",
    a: `Search, check eligibility and visit official application pages for free without an account. Sign in to prepare ${FREE_MONTHLY} applications a month, revise them for free and opt into weekly email alerts.`,
  },
  {
    q: "How do you know what my startup does from just a domain?",
    a: "We read your public homepage, look up when the domain was registered (RDAP), and use AI to work out your sector, stage and region. You can correct any of it on the results page and matches update instantly.",
  },
  {
    q: "How do you decide what I'm eligible for?",
    a: "We check stage, sector, region and founder requirements. When available, AI reviews the most relevant programs against your description. You can edit the profile to rerun the filters. Confirm eligibility with each program before applying.",
  },
  {
    q: "Where does the data come from, and how fresh is it?",
    a: "We start with curated listings and recheck a rotating selection of program pages. A check can miss a changed deadline or eligibility rule. Confirm the current round on the official site before applying.",
  },
  {
    q: "Does Auto-apply submit anything for me?",
    a: "No. We draft answers from your company profile. Review them, then copy a prompt for your AI agent or a pitch email for a VC. You decide what to send and submit it yourself.",
  },
  {
    q: "How much does it cost?",
    a: `You get ${FREE_MONTHLY} free applications every month. Pro is ${MONTHLY.price} a month for ${MONTHLY.monthly} applications. Lifetime is ${LIFETIME.price} once for ${LIFETIME.monthly} applications a month. Revisions are always free.`,
  },
  {
    q: "I don't have a website yet. Can I still use it?",
    a: "Yes. Choose “Describe your idea” and tell us what you’re building. We suggest a profile and match it to programs. You can edit the details at any time.",
  },
  {
    q: "Do you take a cut of the money I raise?",
    a: "No. We never take a percentage of your funding.",
  },
  {
    q: "Are you affiliated with these programs?",
    a: "No. We link straight to each program's official page. Terms change, so always confirm amounts and deadlines there before you apply.",
  },
];

export function Faq() {
  return (
    <div className="divide-y divide-line border-y border-line">
      {FAQS.map((f, i) => (
        <Reveal key={f.q} delay={i * 40}>
          <details className="group py-1">
            <summary className="flex cursor-pointer items-center justify-between gap-6 py-4 max-sm:gap-3 max-sm:py-2 text-left">
              <span className="font-display text-[17px] max-sm:text-[15px] tracking-tight text-fg">{f.q}</span>
              <span className="faq-icon grid size-7 shrink-0 place-items-center  text-muted transition-transform duration-300">
                <svg viewBox="0 0 16 16" className="size-3" aria-hidden>
                  <path d="M8 3v10M3 8h10" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                </svg>
              </span>
            </summary>
            <p className="faq-body max-w-2xl pb-5 text-[15px] max-sm:pb-3 max-sm:text-sm leading-relaxed text-muted">{f.a}</p>
          </details>
        </Reveal>
      ))}
    </div>
  );
}
