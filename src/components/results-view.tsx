"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { track } from "@/lib/analytics";
import { readJson } from "@/lib/read-json";
import { splitMatches, topPicks, type Match } from "@/lib/match";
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
  type Audience,
  type ProgramCard as Card,
  type ProgramType,
  type Region,
  type Sector,
  type Stage,
  type StartupProfile,
} from "@/lib/types";
import { DomainSearch } from "./domain-search";
import { Logo, ProgramCard } from "./program-card";
import { MatchLoader } from "./brand-loader";
import { ProfileEditor } from "./profile-editor";

const AUDIENCES: Audience[] = [
  "students",
  "young",
  "women",
  "underrepresented",
  "researchers",
  "nonprofit",
  "open-source",
  "repeat-founders",
  "solo",
];

function profileFromParams(sp: URLSearchParams): StartupProfile | null {
  if (sp.get("m") !== "1") return null;
  const list = (k: string) => (sp.get(k) ?? "").split(",").filter(Boolean);
  const stage = sp.get("st") as Stage;
  const region = sp.get("r") as Region;
  return {
    domain: null,
    name: sp.get("n") || "Your idea",
    oneLiner: sp.get("desc") ?? "",
    sectors: list("s").filter((s): s is Sector => (SECTORS as readonly string[]).includes(s)),
    stage: (STAGES as readonly string[]).includes(stage) ? stage : "idea",
    region: (REGIONS as readonly string[]).includes(region) ? region : "global",
    ageDays: null,
    signals: ["No website yet — matched on what you told us"],
    audience: list("a").filter((a): a is Audience => (AUDIENCES as string[]).includes(a)),
    confidence: 1,
    method: "manual",
  };
}

const PAGE = 12;

type State = { kind: "loading" } | { kind: "error"; message: string } | { kind: "ready"; profile: StartupProfile };

// Share only requests currently in flight, including React's development remount.
const pending = new Map<string, Promise<StartupProfile>>();

function fetchProfile(domain: string) {
  const existing = pending.get(domain);
  if (existing) return existing;
  const lookup = fetch(`/api/analyze?domain=${encodeURIComponent(domain)}`)
    .then(async (r) => {
      const data = await readJson(r);
      if (!r.ok) throw new Error(data.error ?? "Something went wrong.");
      return data.profile as StartupProfile;
    })
    .finally(() => pending.delete(domain));
  pending.set(domain, lookup);
  return lookup;
}

export function ResultsView({ total }: { total: number }) {
  // Loads alongside the profile, which takes longer.
  const { cards, failed, retry } = useAllCards();
  const sp = useSearchParams();
  const domain = sp.get("d");
  const idea = sp.get("idea");
  const manual = useMemo(() => profileFromParams(new URLSearchParams(sp.toString())), [sp]);

  // Result of the last fetch, tagged with the domain it was for.
  const [fetched, setFetched] = useState<{ domain: string; state: State } | null>(null);

  useEffect(() => {
    if (manual) return;
    if (idea) {
      let profile: StartupProfile | null = null;
      try {
        profile = JSON.parse(sessionStorage.getItem(`fs:idea:${idea}`) || "null");
      } catch {}
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setFetched({
        domain: idea,
        state: profile
          ? { kind: "ready", profile }
          : { kind: "error", message: "This idea is only available in the tab where you entered it." },
      });
      return;
    }
    if (!domain) return;
    let alive = true;
    fetchProfile(domain)
      .then((profile) => {
        if (!alive) return;
        setFetched({ domain, state: { kind: "ready", profile } });
        try {
          localStorage.setItem("fs:profile", JSON.stringify(profile));
        } catch {}
      })
      .catch((e: Error) => {
        if (!alive) return;
        track("search_failed", { input_type: "domain" });
        setFetched({ domain, state: { kind: "error", message: e.message } });
      });
    return () => {
      alive = false;
    };
  }, [domain, manual, idea]);

  const state: State = manual
    ? { kind: "ready", profile: manual }
    : !domain && !idea
      ? { kind: "error", message: "Enter your startup's domain to see matches." }
      : fetched?.domain === (idea || domain)
        ? fetched.state
        : { kind: "loading" };

  if (state.kind === "error")
    return (
      <div className="mx-auto max-w-2xl px-5 py-24 text-center">
        <h1 className="font-display text-3xl font-medium tracking-tight">Let&apos;s try that again</h1>
        <p className="mt-3 text-muted">{state.message}</p>
        <div className="mt-8">
          <DomainSearch size="md" />
        </div>
        <Link href="/idea" className="mt-4 inline-block text-sm text-muted underline underline-offset-4 hover:text-fg">
          No website yet? Describe your idea instead
        </Link>
      </div>
    );

  if (failed)
    return (
      <div className="mx-auto max-w-2xl px-5 py-24 text-center" role="alert">
        <p className="text-muted">Couldn’t load the programs. Check your connection.</p>
        <button className="action mt-6" onClick={retry}>
          Try again
        </button>
      </div>
    );
  if (state.kind === "loading" || !cards) return <MatchLoader domain={domain} total={total} />;

  return <Matches key={idea || state.profile.domain || sp.toString()} initial={state.profile} cards={cards} />;
}

function Matches({ initial, cards }: { initial: StartupProfile; cards: Card[] }) {
  const [profile, setProfile] = useState(initial);
  const [editing, setEditing] = useState(!initial.sectors.length);
  const [type, setType] = useState<ProgramType | "all">("all");
  const [sector, setSector] = useState<Sector | null>(null);
  const [nonDilutive, setNonDilutive] = useState(false);
  const [perksOnly, setPerksOnly] = useState(false);
  const [limit, setLimit] = useState(PAGE);
  const [usefulOpen, setUsefulOpen] = useState(false);
  const [usefulLimit, setUsefulLimit] = useState(PAGE);
  function resetMoreFilters() {
    setLimit(PAGE);
    setUsefulLimit(PAGE);
    setType("all");
    setSector(null);
  }

  const today = useToday();
  const todayKey = today?.toISOString().slice(0, 10) ?? "";
  const found = useMemo(
    () =>
      profile.sectors.length
        ? splitMatches(profile, cards, todayKey ? new Date(`${todayKey}T12:00:00Z`) : null)
        : { matches: [], useful: [] },
    [profile, cards, todayKey],
  );
  const { matches, useful } = useMemo(() => {
    const wanted = ({ card }: Match) => (!nonDilutive || card.equity === "None") && (!perksOnly || card.hasPartnerPerks);
    return { matches: found.matches.filter(wanted), useful: found.useful.filter(wanted) };
  }, [found, nonDilutive, perksOnly]);
  const eligibleCount = found.matches.length + found.useful.length;
  const picks = useMemo(() => topPicks(matches), [matches]);
  const reported = useRef(false);
  useEffect(() => {
    if (reported.current || !todayKey) return;
    reported.current = true;
    track("matches_viewed", { match_count: found.matches.length, method: initial.method });
  }, [todayKey, found.matches.length, initial.method]);
  const more = useMemo(() => matches.filter((m) => !picks.includes(m)), [matches, picks]);

  useEffect(() => {
    try {
      localStorage.setItem("fs:profile", JSON.stringify(profile));
    } catch {}
  }, [profile]);

  const counts = useMemo(() => {
    const c: Record<string, number> = {};
    for (const t of PROGRAM_TYPES) c[t] = more.filter((m) => m.card.type === t).length;
    return c;
  }, [more]);

  const sectorTags = useMemo(() => {
    const freq = new Map<Sector, number>();
    for (const m of more) for (const s of m.card.sectors) freq.set(s, (freq.get(s) ?? 0) + 1);
    return [...freq.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([s]) => s);
  }, [more]);

  const filtered = more.filter(
    (m) => (type === "all" || m.card.type === type) && (!sector || m.card.sectors.includes(sector)),
  );

  return (
    <div className="mx-auto max-w-6xl px-5 pt-10 pb-20 max-sm:pt-5 max-sm:pb-12">
      {/* Profile summary */}
      <section className="animate-fade-up border-b border-line pb-5">
        <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-3 sm:flex sm:items-start sm:justify-between sm:gap-4">
          <div className="contents sm:flex sm:min-w-0 sm:gap-4">
            {profile.domain ? (
              <Logo url={`https://${profile.domain}`} size={48} />
            ) : (
              <span className="grid size-12 shrink-0 place-items-center rounded-lg border border-line-strong bg-surface-2">
                <svg
                  viewBox="0 0 24 24"
                  width="24"
                  height="24"
                  stroke="currentColor"
                  fill="none"
                  strokeWidth="1.6"
                  aria-hidden
                >
                  <path d="M9 18h6m-5 3h4M9 15c0-2-4-3-4-7a7 7 0 0 1 14 0c0 4-4 5-4 7z" />
                </svg>
              </span>
            )}
            <div className="max-sm:contents sm:min-w-0">
              <div className="flex min-w-0 flex-wrap items-center gap-2 max-sm:gap-y-0.5">
                <h1 className="font-display text-2xl max-sm:text-xl font-semibold tracking-tight wrap-anywhere sm:text-3xl">
                  {profile.name}
                </h1>
                {profile.domain && (
                  <a
                    href={`https://${profile.domain}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-mono text-xs wrap-anywhere text-subtle hover:text-muted"
                  >
                    {profile.domain} ↗
                  </a>
                )}
              </div>
              {profile.oneLiner && <p className="col-span-full max-w-2xl text-[15px] leading-relaxed text-muted sm:mt-1">{profile.oneLiner}</p>}
              <div className="col-span-full flex flex-wrap gap-1.5 sm:mt-3">
                <Pill strong>{STAGE_LABEL[profile.stage]}{profile.method === "manual" ? "" : " (estimated)"}</Pill>
                {profile.sectors.map((s) => (
                  <Pill key={s}>{SECTOR_LABEL[s]}</Pill>
                ))}
                <Pill>{profile.region === "global" ? "Region unknown" : REGION_LABEL[profile.region]}</Pill>
                {profile.method === "heuristic" && (
                  <span className="self-center text-xs text-subtle">Estimated from keywords</span>
                )}
              </div>
            </div>
          </div>
          <button
            type="button"
            aria-expanded={editing}
            onClick={() => setEditing((v) => !v)}
            className="shrink-0 self-start rounded-md border border-line-strong px-3 py-2 text-sm text-muted transition-colors hover:text-fg col-start-3 row-start-1 max-sm:self-center max-md:min-h-11 max-sm:px-2"
          >
            {editing ? "Done" : "Edit profile"}
          </button>
        </div>
        <div
          className={`grid transition-[grid-template-rows] duration-300 ease-out ${editing ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}
        >
          <div inert={!editing} className="overflow-hidden">
            <div className="pt-5 pb-1 px-1">
              <ProfileEditor
                profile={profile}
                onChange={(next) => {
                  setProfile(next);
                  resetMoreFilters();
                }}
              />
            </div>
          </div>
        </div>
      </section>

      {eligibleCount > 0 && (
        <div role="group" aria-label="Benefits" className="mt-3 max-sm:mt-1 flex flex-wrap items-center gap-x-6 text-sm">
          <label className="flex min-h-10 max-md:min-h-11 cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              className="size-4 accent-fg"
              checked={nonDilutive}
              onChange={(e) => {
                setNonDilutive(e.target.checked);
                resetMoreFilters();
              }}
            />
            No equity
          </label>
          <label className="flex min-h-10 max-md:min-h-11 cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              className="size-4 accent-fg"
              checked={perksOnly}
              onChange={(e) => {
                setPerksOnly(e.target.checked);
                resetMoreFilters();
              }}
            />
            Credits & perks
          </label>
        </div>
      )}
      {eligibleCount > 0 && !matches.length && !useful.length ? (
        <div className="my-16 text-center">
          <p className="text-muted">No matches with these benefits.</p>
          <button
            className="mt-4 underline underline-offset-4"
            onClick={() => {
              setPerksOnly(false);
              setNonDilutive(false);
            }}
          >
            Clear benefit filters
          </button>
        </div>
      ) : matches.length === 0 ? (
        <div className="mt-16 text-center">
          <p className="text-muted">
            {profile.sectors.length
              ? "No close matches yet. Check the stage, region and sectors in your profile."
              : profile.domain && initial.method === "heuristic"
                ? `We couldn’t read ${profile.domain}. Choose a sector above so we can find relevant programs.`
                : "Choose a sector above so we can find relevant programs."}
          </p>
          <button
            onClick={() => setEditing(true)}
            className="mt-4 rounded-lg bg-fg px-5 py-2 text-sm font-medium text-bg"
          >
            Edit profile
          </button>
        </div>
      ) : (
        <>
          {picks.length > 0 && (
            <section className="mt-6">
              <h2 className="section-title">{profile.compareOnly ? "Sector matches" : "Best matches"}</h2>
              <p className="mt-2 text-muted max-sm:mt-1 max-sm:text-sm">
                {profile.compareOnly
                  ? "These programs back startups in similar sectors. Public companies may not qualify."
                  : `${matches.length} potential ${matches.length === 1 ? "match" : "matches"} across ${cards.length} programs.`}
              </p>
              <div className="program-grid mt-6 max-sm:mt-4">
                {picks.map((m) => (
                  <ProgramCard card={m.card} match={m} key={m.card.slug} />
                ))}
              </div>
            </section>
          )}
          {more.length > 0 && (
            <section className="mt-14 max-sm:mt-9">
              <h2 className="section-title">{!picks.length ? "All matches" : "More matches"}</h2>
              <div className="sticky top-16 max-sm:top-14 z-20 -mx-5 mt-4 border-b border-line bg-bg/85 px-5 py-3 max-sm:py-2 backdrop-blur-xl">
                <div className="scrollbar-none flex gap-1 overflow-x-auto">
                  {(["all", ...PROGRAM_TYPES] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      aria-pressed={type === t}
                      onClick={() => {
                        setLimit(PAGE);
                        setType(t);
                      }}
                      className={`shrink-0 max-md:min-h-11 rounded-md px-3.5 py-1.5 text-sm transition-colors ${
                        type === t ? "bg-fg font-medium text-bg" : "text-muted hover:bg-surface-3 hover:text-fg"
                      }`}
                    >
                      {t === "all" ? "All" : TYPE_PLURAL[t]}{" "}
                      {t !== "all" && <span className="font-mono text-xs opacity-80">{counts[t]}</span>}
                    </button>
                  ))}
                </div>
                {sectorTags.length > 1 && (
                  <div className="scrollbar-none mt-2 flex gap-1.5 overflow-x-auto">
                    {sectorTags.map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => {
                          setLimit(PAGE);
                          setSector(sector === s ? null : s);
                        }}
                        aria-pressed={sector === s}
                        className={`shrink-0 rounded-md border px-3 py-2 max-sm:px-2.5 max-sm:py-1.5 max-md:min-h-11 text-xs transition-colors ${
                          sector === s ? "border-fg text-fg" : "border-line text-subtle hover:text-muted"
                        }`}
                      >
                        {SECTOR_LABEL[s]}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <div className="mt-6 max-sm:mt-4 program-grid">
                {filtered.slice(0, limit).map((m) => (
                  <ProgramCard key={m.card.slug} card={m.card} match={m} />
                ))}
              </div>
              {filtered.length > limit && (
                <div className="mt-10 text-center">
                  <button className="action" onClick={() => setLimit(limit + 24)}>
                    Show more matches ↓
                  </button>
                </div>
              )}
              {filtered.length === 0 && <p className="py-16 text-center text-muted">Nothing for this filter.</p>}
            </section>
          )}
        </>
      )}
      {useful.length > 0 && (
        <section className="mt-14 border-t border-line pt-8 max-sm:mt-9 max-sm:pt-6">
          <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4">
            <div>
              <h2 className="section-title">Might be useful</h2>
              <p className="mt-2 text-muted max-sm:mt-1 max-sm:text-sm">
                {useful.length} looser {useful.length === 1 ? "fit" : "fits"}. Check who can apply before you start.
              </p>
            </div>
            <button type="button" className="action max-sm:w-full" aria-expanded={usefulOpen} aria-controls="might-be-useful"
              onClick={() => setUsefulOpen(!usefulOpen)}>
              {usefulOpen ? "Hide" : `Show ${useful.length === 1 ? "it" : `these ${useful.length}`}`}
            </button>
          </div>
          <div id="might-be-useful" hidden={!usefulOpen}>
            {usefulOpen && (
              <div className="program-grid mt-6 max-sm:mt-4">
                {useful.slice(0, usefulLimit).map((m) => (
                  <ProgramCard key={m.card.slug} card={m.card} match={m} />
                ))}
              </div>
            )}
            {useful.length > usefulLimit && (
              <div className="mt-10 text-center">
                <button type="button" className="action" onClick={() => setUsefulLimit(usefulLimit + 24)}>
                  Show more ↓
                </button>
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  );
}

function Pill({ children, strong }: { children: React.ReactNode; strong?: boolean }) {
  return (
    <span
      className={`rounded-md border px-2.5 py-1 text-[13px] ${
        strong ? "border-line bg-surface-2 text-fg" : "border-line-strong text-muted"
      }`}
    >
      {children}
    </span>
  );
}
