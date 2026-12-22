import type { Cadence, ProgramStatus } from "./types";

/** Where a program is in its application cycle, from the visitor's point of view. */
export type Phase = "active" | "upcoming" | "ended";
export type DeadlineTone = "urgent" | "soon" | "open" | "upcoming" | "ended" | "muted";

export interface PhaseInfo {
  /** null while today's date is unknown (server prerender) and the phase depends on it. */
  phase: Phase | null;
  /** Short line for cards. */
  text: string;
  /** Longer line for the detail page. */
  long: string;
  tone: DeadlineTone;
  /** Days until close (active, dated) or until opening (upcoming, dated). */
  days: number | null;
}

export type PhaseInput = { deadline?: string | null; opensAt?: string | null; cadence: Cadence; status: ProgramStatus };

export const PHASE_LABEL: Record<Phase, string> = { active: "Active", upcoming: "Upcoming", ended: "Ended" };

const DAY = 86_400_000;
const isoDay = (s?: string | null) => (s && /^\d{4}-\d{2}-\d{2}/.test(s) ? s.slice(0, 10) : null);

function fmt(iso: string, withYear: boolean) {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    ...(withYear ? { year: "numeric" } : {}),
    timeZone: "UTC",
  });
}

/** Whole days from `now` until the end of `iso` (UTC). Negative once that day has passed. */
export function daysUntil(iso: string, now: Date) {
  return Math.floor((Date.parse(`${iso}T23:59:59Z`) - now.getTime()) / DAY);
}

const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;

/**
 * `now = null` means today is unknown (server prerender). Dated programs then show
 * plain dates with no phase, so cached HTML never states something stale.
 */
export function programPhase(p: PhaseInput, now: Date | null): PhaseInfo {
  const deadline = isoDay(p.deadline);
  const opensAt = isoDay(p.opensAt);

  if (!now) {
    if (opensAt && p.status !== "open") return { phase: null, text: `Opens ${fmt(opensAt, true)}`, long: `Applications open ${fmt(opensAt, true)}`, tone: "upcoming", days: null };
    if (deadline) return { phase: null, text: `Deadline ${fmt(deadline, true)}`, long: `Deadline ${fmt(deadline, true)}`, tone: "muted", days: null };
    // Undated programs don't depend on the clock.
    return programPhase({ ...p, deadline: null, opensAt: null }, new Date(0));
  }

  const year = now.getUTCFullYear();
  const short = (iso: string) => fmt(iso, Number(iso.slice(0, 4)) !== year);
  const toClose = deadline ? daysUntil(deadline, now) : null;
  const toOpen = opensAt ? daysUntil(opensAt, now) : null;

  // 1. A future opening date wins: the next round is announced.
  if (opensAt && toOpen !== null && toOpen > 0) {
    const when = `in ${plural(toOpen, "day")}`;
    const closedBefore = toClose !== null && toClose < 0;
    return {
      phase: "upcoming",
      text: closedBefore ? `Closed · reopens ${short(opensAt)} (${when})` : `Opens ${short(opensAt)} · ${when}`,
      long: `${closedBefore ? `Applications closed ${fmt(deadline!, true)}. ` : ""}Next applications open ${fmt(opensAt, true)} (${when}).`,
      tone: "upcoming",
      days: toOpen,
    };
  }

  // A program can close early even with a future deadline on file.
  if ((toClose !== null && toClose < 0) || p.status === "closed") {
    const recurring = p.cadence === "batch" || p.cadence === "rounds";
    const closedOn = deadline && toClose !== null && toClose < 0 ? ` ${short(deadline)}` : "";
    return {
      phase: "ended",
      text: `Applications closed${closedOn} · ${recurring ? "next round TBA" : "reopening TBA"}`,
      long: `Applications closed${deadline && toClose !== null && toClose < 0 ? ` on ${fmt(deadline, true)}` : ""}. The next opening date has not been announced.`,
      tone: "ended",
      days: null,
    };
  }

  // 3. Announced but not open yet, date unknown.
  if (p.status === "upcoming") {
    return { phase: "upcoming", text: "Opening soon · date TBA", long: "Applications open soon. Exact date not announced yet.", tone: "upcoming", days: null };
  }

  // 4. Open now.
  if (deadline && toClose !== null) {
    if (toClose === 0) return { phase: "active", text: "Closes today", long: `Closes today (${fmt(deadline, true)})`, tone: "urgent", days: 0 };
    const left = plural(toClose, "day");
    if (toClose <= 7) return { phase: "active", text: `Closes ${short(deadline)} · ${left} left`, long: `Closes ${fmt(deadline, true)}, ${left} left`, tone: "urgent", days: toClose };
    if (toClose <= 30) return { phase: "active", text: `Closes ${short(deadline)} · ${left} left`, long: `Closes ${fmt(deadline, true)}, ${left} left`, tone: "soon", days: toClose };
    return { phase: "active", text: `Closes ${short(deadline)}`, long: `Closes ${fmt(deadline, true)} (${left} left)`, tone: "open", days: toClose };
  }
  switch (p.cadence) {
    case "batch":
      return { phase: "active", text: "Open · batch dates on site", long: "Runs in batches. Check the official site for the current deadline.", tone: "muted", days: null };
    case "rounds":
      return { phase: "active", text: "Open · round dates on site", long: "Opens in rounds. Check the official site for the current deadline.", tone: "muted", days: null };
    default:
      return { phase: "active", text: "No deadline · apply anytime", long: "No deadline: apply anytime", tone: "open", days: null };
  }
}

/**
 * Two lines for a "Deadline" cell: the date (or how intake works), then what it
 * means today. The date line is the same before and after hydration.
 */
export function deadlineLines(p: PhaseInput, now: Date | null): { main: string; sub: string; tone: DeadlineTone } {
  const { phase, tone, days } = programPhase(p, now);
  const deadline = isoDay(p.deadline);
  const opensAt = isoDay(p.opensAt);
  if (opensAt && (phase === "upcoming" || (!now && p.status !== "open"))) {
    return { main: `Opens ${fmt(opensAt, true)}`, sub: days === null ? "" : `in ${plural(days, "day")}`, tone };
  }
  if (phase === "upcoming") return { main: "Opening soon", sub: "Date TBA", tone };
  if (phase === "ended") {
    const next = p.cadence === "batch" || p.cadence === "rounds" ? "Next round TBA" : "Reopening TBA";
    return deadline ? { main: fmt(deadline, true), sub: `Closed · ${next}`, tone } : { main: "Closed", sub: next, tone };
  }
  if (deadline) {
    const sub = days === null ? "" : days === 0 ? "Closes today" : `${plural(days, "day")} left`;
    return { main: fmt(deadline, true), sub, tone };
  }
  if (p.cadence === "batch") return { main: "Runs in batches", sub: "Dates on official site", tone };
  if (p.cadence === "rounds") return { main: "Runs in rounds", sub: "Dates on official site", tone };
  return { main: "No deadline", sub: "Apply anytime", tone };
}

/** Sort key: active (soonest deadline first) → upcoming → ended. */
export function phaseRank(info: PhaseInfo) {
  const base = info.phase === "ended" ? 2_000_000 : info.phase === "upcoming" ? 1_000_000 : 0;
  return base + (info.days ?? 999_999 - 1);
}
