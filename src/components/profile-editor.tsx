"use client";

import { useId, useRef, useState } from "react";
import {
  REGION_LABEL,
  REGIONS,
  SECTOR_LABEL,
  SECTORS,
  STAGE_LABEL,
  STAGES,
  type Audience,
  type Region,
  type Stage,
  type StartupProfile,
} from "@/lib/types";

const AUDIENCE_TOGGLES: { key: Audience; label: string }[] = [
  { key: "solo", label: "Solo founder" },
  { key: "students", label: "Student founder" },
  { key: "young", label: "Under 23" },
  { key: "women", label: "Woman founder" },
  { key: "underrepresented", label: "Underrepresented founder" },
  { key: "repeat-founders", label: "Repeat founder" },
  { key: "researchers", label: "Researcher" },
  { key: "nonprofit", label: "Nonprofit" },
  { key: "open-source", label: "Open source" },
];

export function ProfileEditor({
  profile,
  onChange,
}: {
  profile: StartupProfile;
  onChange: (p: StartupProfile) => void;
}) {
  const set = (patch: Partial<StartupProfile>) =>
    onChange({ ...profile, ...patch, ranked: undefined, method: "manual" });

  const [open, setOpen] = useState<"sectors" | "audience" | null>(null);
  const id = useId();
  const root = useRef<HTMLDivElement>(null);

  function toggle<T extends string>(values: T[], value: T) {
    return values.includes(value) ? values.filter((v) => v !== value) : [...values, value];
  }

  function filterButton(key: "sectors" | "audience", label: string, values: string[]) {
    const expanded = open === key;
    return (
      <button
        type="button"
        aria-expanded={expanded}
        aria-controls={id}
        onClick={() => setOpen(expanded ? null : key)}
        className="flex min-h-12 min-w-0 items-center justify-between gap-1 rounded-md border border-line-strong px-3 py-2 text-left hover:border-fg aria-expanded:border-fg"
      >
        <span className="min-w-0">
          <span className="block text-xs text-muted">{label}</span>
          <span className="block truncate text-sm font-medium">
            {values.length > 1
              ? `${values.length} selected`
              : values[0] || (key === "sectors" ? "Choose sector" : "Optional")}
          </span>
        </span>
        <svg
          width="14"
          height="14"
          viewBox="0 0 16 16"
          aria-hidden
          className={expanded ? "shrink-0 rotate-180" : "shrink-0"}
        >
          <path d="m3 6 5 5 5-5" fill="none" stroke="currentColor" strokeWidth="1.5" />
        </svg>
      </button>
    );
  }

  return (
    <div
      className="@container"
      ref={root}
      onKeyDown={(event) => {
        if (event.key === "Escape" && open) {
          root.current?.querySelector<HTMLButtonElement>('button[aria-expanded="true"]')?.focus();
          setOpen(null);
        }
      }}
    >
      <div className="grid grid-cols-2 gap-2 @2xl:grid-cols-4">
        <label className="rounded-md border border-line-strong px-3 py-2 text-xs text-muted focus-within:border-fg hover:border-fg">
          Stage
          <select
            value={profile.stage}
            onChange={(e) => set({ stage: e.target.value as Stage })}
            className="block w-full cursor-pointer bg-bg text-sm font-medium text-fg"
          >
            {STAGES.map((s) => (
              <option key={s} value={s}>
                {STAGE_LABEL[s]}
              </option>
            ))}
          </select>
        </label>
        {filterButton(
          "sectors",
          "Sector",
          profile.sectors.map((s) => SECTOR_LABEL[s]),
        )}
        <label className="rounded-md border border-line-strong px-3 py-2 text-xs text-muted focus-within:border-fg hover:border-fg">
          Based in
          <select
            value={profile.region}
            onChange={(e) => set({ region: e.target.value as Region })}
            className="block w-full cursor-pointer bg-bg text-sm font-medium text-fg"
          >
            {REGIONS.map((r) => (
              <option key={r} value={r}>
                {r === "global" ? "Anywhere" : REGION_LABEL[r]}
              </option>
            ))}
          </select>
        </label>
        {filterButton(
          "audience",
          "About you",
          AUDIENCE_TOGGLES.filter((a) => profile.audience.includes(a.key)).map((a) => a.label),
        )}
      </div>
      <div id={id}>
        {open && (
          <fieldset className="mt-4 min-w-0">
            <legend className="text-sm font-medium">
              {open === "sectors" ? "Choose up to 4 sectors" : "Select all that apply"}
            </legend>
            <div
              className={
                open === "sectors"
                  ? "mt-2 grid grid-cols-2 gap-x-3 @lg:grid-cols-3 @3xl:grid-cols-5"
                  : "mt-2 grid gap-x-4 @md:grid-cols-2 @3xl:grid-cols-3"
              }
            >
              {open === "sectors"
                ? SECTORS.map((s) => (
                    <Option
                      key={s}
                      label={SECTOR_LABEL[s]}
                      checked={profile.sectors.includes(s)}
                      disabled={profile.sectors.length >= 4 && !profile.sectors.includes(s)}
                      onChange={() => set({ sectors: toggle(profile.sectors, s) })}
                    />
                  ))
                : AUDIENCE_TOGGLES.map(({ key, label }) => (
                    <Option
                      key={key}
                      label={label}
                      checked={profile.audience.includes(key)}
                      onChange={() => set({ audience: toggle(profile.audience, key) })}
                    />
                  ))}
            </div>
          </fieldset>
        )}
      </div>
    </div>
  );
}

function Option({ label, ...props }: { label: string; checked: boolean; disabled?: boolean; onChange: () => void }) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-2 text-[13px] text-muted hover:text-fg has-checked:font-medium has-checked:text-fg has-disabled:cursor-default has-disabled:opacity-55 @2xl:min-h-9 @2xl:text-sm">
      <input type="checkbox" className="size-4 shrink-0 cursor-[inherit] accent-fg" {...props} />
      {label}
    </label>
  );
}
