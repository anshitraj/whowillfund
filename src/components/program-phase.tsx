"use client";

import Link from "next/link";
import { deadlineLines, PHASE_LABEL, programPhase, type Phase, type PhaseInput } from "@/lib/deadline";
import { useToday } from "@/lib/use-today";

export const PHASE_STYLE: Record<Phase, { pill: string; dot: string }> = {
  active: { pill: "border-grant/40 bg-grant/5 text-grant", dot: "bg-grant" },
  upcoming: { pill: "border-accelerator/40 bg-accelerator/5 text-accelerator", dot: "bg-accelerator" },
  ended: { pill: "border-line-strong bg-surface-2 text-muted", dot: "bg-subtle" },
};

function usePhase(p: PhaseInput) {
  return programPhase(p, useToday());
}

export function DeadlineValue({ p }: { p: PhaseInput }) {
  const { main, sub, tone } = deadlineLines(p, useToday());
  const color = tone === "urgent" ? "text-danger" : tone === "soon" ? "text-fellowship" : "text-subtle";
  return (
    <>
      <span className="block">{main}</span>
      <span className={`block min-h-5 text-xs leading-5 ${color}`}>{sub}</span>
    </>
  );
}

export function RailActions({
  p,
  slug,
  applyUrl,
  compact = false,
  venture = false,
}: {
  p: PhaseInput;
  slug: string;
  applyUrl: string;
  compact?: boolean;
  venture?: boolean;
}) {
  const { phase, long } = usePhase(p);
  return (
    <div className={compact ? "flex flex-wrap gap-3 max-sm:grid max-sm:grid-cols-2 max-sm:gap-2 max-sm:[&_.action]:px-2 max-sm:[&_.action]:text-sm" : "grid gap-3 border-t border-line pt-5"}>
      {!compact && (
        <p className="mb-1 text-sm leading-relaxed text-muted">
          {phase && <strong className="font-medium text-fg">{PHASE_LABEL[phase]} · </strong>}
          {long}
        </p>
      )}
      <a href={applyUrl} target="_blank" rel="noopener noreferrer" className="action action-primary">
        {phase === "active" ? "Apply now" : "Visit program"} <span aria-hidden>↗</span>
      </a>
      {phase === "ended" ? (
        <Link href="/programs" className="action">
          All programs
        </Link>
      ) : (
        <Link href={`/auto-apply?p=${slug}`} className="action">
          {venture ? "Pitch this VC" : phase === "upcoming" ? "Prepare draft" : "Auto-apply"}
        </Link>
      )}
    </div>
  );
}
