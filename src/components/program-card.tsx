import Link from "next/link";
import { WhoCanApply } from "./places";
import { DeadlineValue } from "./program-phase";
import { Logo } from "./program-logo";
import type { Match } from "@/lib/match";
import {
  SECTOR_LABEL,
  STAGE_LABEL,
  STAGES,
  TYPE_LABEL,
  type ProgramCard as Card,
  type ProgramType,
  type Stage,
} from "@/lib/types";

export { Logo };

const COLORS: Record<string, string> = {
  "y-combinator": "#ff6a20",
  "thiel-fellowship": "#1b1b1b",
  "eic-accelerator": "#397ef2",
  "a16z-speedrun": "#242433",
  "ethereum-foundation-esp": "#677cd4",
  "hustle-fund": "#00856f",
  "surge-by-peak-xv": "#713eff",
  "surge-accelerator": "#713eff",
  "accel-atoms": "#272425",
  "startup-india-seed-fund-scheme": "#eb6732",
  "stellaris-venture-partners": "#2773a8",
  "z-fellows-programme": "#2246bb",
  "aleo-network-foundation-developer-grants": "#191919",
  "iimb-b-founders-program": "#384da4",
  "redpoint-ventures": "#d42e33",
};
const PALETTE = ["#275abb", "#176959", "#1e1e21", "#c0462a", "#3969b0", "#624f96", "#177885", "#af3946"];

export function ProgramBand({ card, children }: { card: Card; children?: React.ReactNode }) {
  const index = Array.from(card.slug).reduce((v, c) => (v * 31 + c.charCodeAt(0)) | 0, 0);
  const color = COLORS[card.slug] ?? PALETTE[Math.abs(index) % PALETTE.length];
  return (
    <div className="program-band" style={{ backgroundColor: color }}>
      {children}
    </div>
  );
}

export function hostOf(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

export function stageRange(stages: Stage[]) {
  const sorted = [...stages].sort((a, b) => STAGES.indexOf(a) - STAGES.indexOf(b));
  if (!sorted.length || sorted.length === STAGES.length) return "All stages";
  if (sorted.length === 1) return STAGE_LABEL[sorted[0]];
  return `${STAGE_LABEL[sorted[0]]}–${STAGE_LABEL[sorted[sorted.length - 1]]}`;
}

export function Chip({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center rounded-md border border-line px-2 py-1 text-xs leading-4 text-muted">
      {children}
    </span>
  );
}

export function TypeBadge({ type }: { type: ProgramType }) {
  return <Chip>{TYPE_LABEL[type]}</Chip>;
}

export function ProgramTags({ card, full = false }: { card: Card; full?: boolean }) {
  const tags = [
    ...(card.equity === "None" ? ["Non-dilutive"] : []),
    ...(card.sectors.length ? card.sectors.map((s) => SECTOR_LABEL[s]) : ["Any sector"]),
  ];
  return (
    <div className="flex flex-wrap gap-1.5">
      {tags.slice(0, full ? tags.length : 3).map((tag) => (
        <Chip key={tag}>{tag}</Chip>
      ))}
    </div>
  );
}

export function ProgramCard({ card, match }: { card: Card; match?: Match }) {
  return (
    <article className="program-card group relative flex h-full min-w-0 flex-col rounded-2xl border border-line bg-bg transition-colors hover:border-line-strong">
      <ProgramBand card={card} />
      <div className="program-card-body flex flex-1 flex-col px-5 pb-5 xl:px-6 xl:pb-6">
        <div className="relative -mt-8 w-fit rounded-2xl bg-bg p-1 max-sm:row-span-2 max-sm:mt-0 max-sm:p-0 max-sm:[zoom:.74]">
          <Logo slug={card.slug} name={card.name} url={card.website} size={54} />
        </div>
        <h3 className="mt-4 font-display text-[22px] leading-[1.2] font-semibold tracking-[-.035em] max-sm:mt-0 max-sm:pr-7 max-sm:text-[17px] max-sm:tracking-[-.025em]">{card.name}</h3>
        <p className="mt-1.5 font-mono text-xs leading-5 text-subtle max-sm:mt-0 max-sm:text-[11px] max-sm:leading-4">{TYPE_LABEL[card.type]}</p>
        <p className="mt-4 mb-5 line-clamp-3 text-[15px] leading-[1.6] text-muted max-sm:mt-2.5 max-sm:mb-3 max-sm:line-clamp-2 max-sm:text-sm max-sm:leading-[1.45]">{card.summary}</p>
        <dl className="mt-auto grid grid-cols-2 gap-x-3 gap-y-4 border-y border-line py-4 max-sm:gap-y-2 max-sm:border-b-0 max-sm:pt-2.5 max-sm:pb-0">
          {[
            ["Funding", card.amount],
            ["Stage", stageRange(card.stages)],
          ].map(([label, value]) => (
            <div key={label} className="flex min-w-0 flex-col gap-1 max-sm:gap-0">
              <dt className="eyebrow">{label}</dt>
              <dd
                className={`font-mono font-medium tracking-tight max-sm:line-clamp-2 ${value.length > 22 ? "text-[13px] max-sm:text-xs" : "text-sm max-sm:text-[13px] xl:text-[15px]"}`}
              >
                {value}
              </dd>
            </div>
          ))}
          <div className="flex min-w-0 flex-col gap-1 max-sm:gap-0">
            <dt className="eyebrow">Who can apply</dt>
            <dd className="text-sm leading-5 font-medium max-sm:text-[13px]">
              <WhoCanApply p={card} />
            </dd>
          </div>
          <div className="flex min-w-0 flex-col gap-1 max-sm:gap-0">
            <dt className="eyebrow">Deadline</dt>
            <dd className="text-sm leading-5 font-medium max-sm:text-[13px]">
              <DeadlineValue p={card} />
            </dd>
          </div>
        </dl>
        <div className="my-4 max-sm:hidden">
          <ProgramTags card={card} />
        </div>
        {match && (
          <div className="mb-4 text-[13px] leading-5 text-muted max-sm:mt-2.5 max-sm:mb-0">
            {match.warnings.map((w) => (
              <p key={w} className="mb-1 text-fellowship">
                {w}
              </p>
            ))}
            <details className="relative z-10 w-fit">
              <summary className="flex items-center gap-2 font-medium hover:text-fg">
                Why this matches{" "}
                <span aria-hidden className="faq-icon text-base transition-transform">
                  +
                </span>
              </summary>
              <ul className="mt-1 list-inside list-disc">
                {match.reasons.map((r) => (
                  <li key={r}>{r}</li>
                ))}
              </ul>
            </details>
          </div>
        )}
        <Link
          href={`/p/${card.slug}`}
          prefetch={false}
          aria-label={`View program – ${card.name}`}
          className="action after:absolute after:inset-0"
        >
          <span className="max-sm:sr-only">View program</span> <span aria-hidden>→</span>
        </Link>
      </div>
    </article>
  );
}

export function ProgramCardSkeleton() {
  return (
    <div className="rounded-2xl border border-line p-5 max-sm:p-3.5" aria-hidden>
      <div className="skeleton h-28 rounded-lg max-sm:h-10 max-sm:w-10" />
      <div className="skeleton mt-5 h-6 w-2/3 max-sm:mt-3 max-sm:h-4" />
      <div className="skeleton mt-4 h-20 max-sm:mt-3" />
      <div className="skeleton mt-6 h-12 rounded-lg max-sm:hidden" />
    </div>
  );
}
