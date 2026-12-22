"use client";

import { useEffect, useMemo, useState } from "react";
import { COUNTRIES, COUNTRY_OPTIONS, reach } from "@/lib/countries";
import { fitsMandate } from "@/lib/match";
import { ProgramCard, ProgramCardSkeleton } from "@/components/program-card";
import { PHASE_STYLE } from "@/components/program-phase";
import { PHASE_LABEL, phaseRank, programPhase, type Phase, type PhaseInfo } from "@/lib/deadline";
import { inScope, type Scope } from "@/lib/scope";
import { useAllCards } from "@/lib/use-all-cards";
import { useToday } from "@/lib/use-today";
import {
  PROGRAM_TYPES,
  REGION_LABEL,
  REGIONS,
  SECTOR_LABEL,
  SECTORS,
  STAGE_LABEL,
  STAGES,
  TYPE_PLURAL,
  type ProgramCard as Card,
  type ProgramType,
  type Region,
  type Sector,
  type Stage,
} from "@/lib/types";

type Sort = "relevance" | "deadline" | "amount" | "name" | "newest";

interface Filters {
  q: string;
  type: ProgramType | "";
  sector: Sector | "";
  stage: Stage | "";
  region: Region | "";
  country: string;
  nd: boolean;
  phase: Phase | "";
  sort: Sort;
}

const PHASES: Phase[] = ["active", "upcoming", "ended"];

const EMPTY: Filters = { q: "", type: "", sector: "", stage: "", region: "", country: "", nd: false, phase: "", sort: "relevance" };

function readUrl(): Filters {
  const sp = new URLSearchParams(window.location.search);
  const pick = <T extends string>(k: string, allowed: readonly T[]) => {
    const v = sp.get(k) as T;
    return allowed.includes(v) ? v : ("" as const);
  };
  return {
    q: sp.get("q") ?? "",
    type: pick("type", PROGRAM_TYPES),
    sector: pick("sector", SECTORS),
    stage: pick("stage", STAGES),
    region: pick("region", REGIONS),
    country: pick("country", Object.keys(COUNTRIES)),
    nd: sp.get("nd") === "1",
    phase: pick("status", PHASES),
    sort: (pick("sort", ["relevance", "deadline", "amount", "name", "newest"] as const) || "relevance") as Sort,
  };
}

function writeUrl(f: Filters) {
  const sp = new URLSearchParams();
  if (f.q) sp.set("q", f.q);
  if (f.type) sp.set("type", f.type);
  if (f.sector) sp.set("sector", f.sector);
  if (f.stage) sp.set("stage", f.stage);
  if (f.region) sp.set("region", f.region);
  if (f.country) sp.set("country", f.country);
  if (f.nd) sp.set("nd", "1");
  if (f.phase) sp.set("status", f.phase);
  if (f.sort !== "relevance") sp.set("sort", f.sort);
  const qs = sp.toString();
  window.history.replaceState(null, "", qs ? `?${qs}` : window.location.pathname);
}

const ALL: Scope = {};

/** Shows the first page at once and loads the rest of the index in the background for search and filters. */
export function Browse({
  first,
  total,
  counts,
  scope = ALL,
}: {
  first: Card[];
  total: number;
  counts: Record<ProgramType, number>;
  scope?: Scope;
}) {
  const { country, topic } = scope;
  const complete = first.length >= total;
  const { cards: index, failed, retry } = useAllCards(!complete);
  const loaded = complete || !!index;
  const cards = useMemo(
    () => (complete || !index ? first : inScope(index, { country, topic })),
    [complete, index, first, country, topic],
  );
  const [f, setF] = useState<Filters>(EMPTY);
  const [expanded, setExpanded] = useState(false);
  const [limit, setLimit] = useState(24);
  const [ready, setReady] = useState(false);

  // Read filters from the URL after mount so the list itself stays in the static shell.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setF(readUrl());
    setReady(true);
  }, []);
  useEffect(() => {
    if (ready) writeUrl(f);
  }, [f, ready]);

  const set = (patch: Partial<Filters>) => {
    setLimit(24);
    setF((prev) => ({ ...prev, ...patch }));
  };

  // Phase depends on today's date, so it is computed in the browser only.
  const today = useToday();
  const todayKey = today?.toISOString().slice(0, 10) ?? "";
  const phases = useMemo(() => {
    const m = new Map<string, PhaseInfo>();
    if (todayKey) {
      const now = new Date(`${todayKey}T12:00:00Z`);
      for (const c of cards) m.set(c.slug, programPhase(c, now));
    }
    return m;
  }, [cards, todayKey]);
  const phaseCounts = useMemo(() => {
    const n: Record<Phase, number> = { active: 0, upcoming: 0, ended: 0 };
    for (const info of phases.values()) if (info.phase) n[info.phase]++;
    return n;
  }, [phases]);

  const results = useMemo(() => {
    const q = f.q.trim().toLowerCase();
    const ph = (c: Card) => phases.get(c.slug)?.phase ?? null;
    const list = cards.filter(
      (c) =>
        (!f.phase || !phases.size || ph(c) === f.phase) &&
        (!f.type || c.type === f.type) &&
        (!f.sector || fitsMandate(c, [f.sector])) &&
        (!f.stage || c.stages.includes(f.stage)) &&
        (!f.region || c.regions.includes(f.region) || c.regions.includes("global")) &&
        (!f.country || reach(c, f.country) !== null) &&
        (!f.nd || c.equity === "None") &&
        (!q || `${c.name} ${c.org} ${c.summary} ${c.sectors.join(" ")}`.toLowerCase().includes(q)),
    );
    // Programs naming the country first, then its area, then worldwide ones.
    if (f.country) list.sort((a, b) => reach(a, f.country)! - reach(b, f.country)!);
    if (f.sector) {
      // Sector-specific programs first, then sector-agnostic ones.
      list.sort(
        (a, b) => Number(b.sectors.includes(f.sector as Sector)) - Number(a.sectors.includes(f.sector as Sector)),
      );
    }
    if (f.sort === "deadline" && phases.size) {
      // Soonest deadline first, then rolling, then upcoming (soonest opening), then ended.
      list.sort((a, b) => phaseRank(phases.get(a.slug)!) - phaseRank(phases.get(b.slug)!));
    }
    if (f.sort === "amount") list.sort((a, b) => (b.amountUsd ?? 0) - (a.amountUsd ?? 0));
    if (f.sort === "name") list.sort((a, b) => a.name.localeCompare(b.name));
    if (f.sort === "newest") list.sort((a, b) => b.addedAt.localeCompare(a.addedAt));
    // Ended rounds always go last (stable sort keeps the order above).
    if (phases.size) list.sort((a, b) => Number(ph(a) === "ended") - Number(ph(b) === "ended"));
    return list;
  }, [cards, f, phases]);

  const active = f.type || f.sector || f.stage || f.region || f.country || f.nd || f.q || f.phase;
  const narrowed = !!active || f.sort !== "relevance";
  /** Filters need every program, so their results have to wait for the full list. */
  const waiting = narrowed && !loaded;
  const count = loaded ? results.length : total;


  return (
    <div>
      <div className="z-20 border-b border-line bg-bg pb-5 max-sm:pb-3 lg:sticky lg:top-16 lg:pt-3">
        <div className="flex flex-wrap items-center gap-2 lg:flex-nowrap">
          <div className="relative min-w-0 flex-1">
            <svg
              viewBox="0 0 24 24"
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-subtle"
              aria-hidden
            >
              <circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" strokeWidth="1.8" />
              <path d="m20 20-3.5-3.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
            <input
              value={f.q}
              onChange={(e) => set({ q: e.target.value })}
              placeholder="Search programs…"
              aria-label="Search programs"
              className="h-10 max-md:h-12 w-full rounded-lg border border-line-strong bg-surface pr-3 pl-9 text-sm outline-none placeholder:text-subtle focus:border-[#555]"
            />
          </div>
          <button
            className="h-10 max-md:h-12 rounded-lg border border-line-strong px-3 text-sm md:hidden"
            type="button"
            aria-expanded={expanded}
            onClick={() => setExpanded(!expanded)}
          >
            {expanded ? "Hide filters" : "Filters"}{" "}
            {f.type || f.phase || f.nd || f.stage || f.region || f.country || f.sector || f.sort !== "relevance" ? "•" : ""}
          </button>
          <div className={`${expanded ? "grid" : "hidden"} w-full grid-cols-2 gap-2 md:flex lg:w-auto`}>
            <Select
              value={f.sector}
              onChange={(v) => set({ sector: v as Sector | "" })}
              label="Sector"
              options={SECTORS.map((s) => [s, SECTOR_LABEL[s]])}
            />
            <Select
              value={f.stage}
              onChange={(v) => set({ stage: v as Stage | "" })}
              label="Stage"
              options={STAGES.map((s) => [s, STAGE_LABEL[s]])}
            />
            {!country && (
              <>
                <Select
                  value={f.region}
                  onChange={(v) => set({ region: v as Region | "" })}
                  label="Region"
                  options={REGIONS.filter((r) => r !== "global").map((r) => [r, REGION_LABEL[r]])}
                />
                <Select
                  value={f.country}
                  onChange={(v) => set({ country: v })}
                  label="Country"
                  options={COUNTRY_OPTIONS}
                />
              </>
            )}
            <Select
              value={f.sort}
              onChange={(v) => set({ sort: (v || "relevance") as Sort })}
              label="Sort"
              options={[
                ["relevance", "Relevance"],
                ["deadline", "Closing soon"],
                ["amount", "Largest amount"],
                ["newest", "Newest"],
                ["name", "A–Z"],
              ]}
              hideEmpty
            />
          </div>
        </div>
        <div className={`${expanded ? "flex" : "hidden"} mt-3 flex-wrap items-center gap-2 md:flex`}>
          {(["", ...PROGRAM_TYPES] as const).map((t) => {
            const n = t ? counts[t] : total;
            return (
              <button
                key={t || "all"}
                type="button"
                aria-pressed={f.type === t}
                onClick={() => set({ type: t })}
                className={`shrink-0 max-md:min-h-11 rounded-md px-2.5 py-2 text-[13px] transition-colors ${
                  f.type === t ? "bg-fg font-medium text-bg" : "text-muted hover:bg-surface-3 hover:text-fg"
                }`}
              >
                {t ? TYPE_PLURAL[t] : "All"} <span className="font-mono text-xs opacity-80">{n}</span>
              </button>
            );
          })}
          <span className="mx-1 hidden h-5 w-px shrink-0 bg-line xl:block" />
          {PHASES.map((p) => {
            const on = f.phase === p;
            return (
              <button
                key={p}
                type="button"
                onClick={() => set({ phase: on ? "" : p })}
                aria-pressed={on}
                className={`inline-flex shrink-0 items-center gap-1.5 max-md:min-h-11 rounded-md border px-2.5 py-2 text-[13px] transition-colors ${
                  on ? PHASE_STYLE[p].pill : "border-line text-muted hover:text-fg"
                }`}
              >
                <span className={`size-1.5 rounded-full ${PHASE_STYLE[p].dot}`} />
                {PHASE_LABEL[p]}
                {loaded && phases.size > 0 && <span className="font-mono text-xs opacity-80">{phaseCounts[p]}</span>}
              </button>
            );
          })}
          <span className="mx-1 hidden h-5 w-px shrink-0 bg-line xl:block" />
          <button
            type="button"
            onClick={() => set({ nd: !f.nd })}
            aria-pressed={f.nd}
            className={`shrink-0 rounded-md border px-2.5 py-2 text-[13px] transition-colors ${
              f.nd ? "border-grant/50 bg-grant/10 text-grant" : "border-line text-muted hover:text-fg"
            }`}
          >
            Non-dilutive
          </button>
          {active && (
            <button
              type="button"
              onClick={() => set(EMPTY)}
              className="ml-auto shrink-0 px-2 text-sm text-subtle hover:text-fg"
            >
              Clear
            </button>
          )}
        </div>
      </div>

      <p className="mt-5 max-sm:mt-3 text-sm text-subtle" role="status">
        {waiting ? (
          failed ? "" : "Loading programs…"
        ) : (
          <>
            <span className="font-mono text-muted">{count}</span> {count === 1 ? "program" : "programs"}
          </>
        )}
      </p>
      <div className="mt-3 program-grid">
        {waiting && !failed && [0, 1, 2].map((i) => <ProgramCardSkeleton key={i} />)}
        {!waiting && results.slice(0, limit).map((c) => (
          <div key={c.slug} className="min-w-0 [content-visibility:auto] [contain-intrinsic-size:auto_575px] max-md:[contain-intrinsic-size:auto_510px]">
            <ProgramCard card={c} />
          </div>
        ))}
      </div>
      {!waiting && count > limit && (
        <div className="mt-10 max-sm:mt-6 text-center">
          <button className="action" onClick={() => setLimit(limit + 24)}>
            Show more programs ↓
          </button>
        </div>
      )}
      {failed && !loaded && (waiting || limit > first.length) && (
        <div className="py-20 text-center text-muted" role="alert">
          Couldn’t load the full list.{" "}
          <button className="underline underline-offset-4 hover:text-fg" onClick={retry}>
            Try again
          </button>
        </div>
      )}
      {!waiting && results.length === 0 && (
        <div className="py-20 text-center text-muted">
          Nothing matches those filters.{" "}
          <button className="underline underline-offset-4 hover:text-fg" onClick={() => set(EMPTY)}>
            Clear filters
          </button>
        </div>
      )}
    </div>
  );
}

function Select({
  value,
  onChange,
  label,
  options,
  hideEmpty,
}: {
  value: string;
  onChange: (v: string) => void;
  label: string;
  options: [string, string][];
  hideEmpty?: boolean;
}) {
  return (
    <label className="relative min-w-0 md:max-w-40">
      <span className="sr-only">{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`h-10 max-md:h-12 w-full appearance-none rounded-lg border bg-surface pr-8 pl-3 text-sm outline-none focus:border-[#555] ${
          value && !hideEmpty ? "border-fg/60 text-fg" : "border-line-strong text-muted"
        }`}
      >
        {!hideEmpty && <option value="">{label}: Any</option>}
        {options.map(([v, l]) => (
          <option key={v} value={v}>
            {hideEmpty ? `${label}: ${l}` : l}
          </option>
        ))}
      </select>
      <svg
        viewBox="0 0 16 16"
        className="pointer-events-none absolute top-1/2 right-2.5 size-3 -translate-y-1/2 text-subtle"
        aria-hidden
      >
        <path d="m4 6 4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    </label>
  );
}
