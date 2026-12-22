import { placeFlag, placeName, placesOf, placeSummary } from "@/lib/countries";
import type { Region } from "@/lib/types";

/** Decorative: always shown next to the country name. SVG because Windows has no flag emoji. */
export function Flag({ code, width = 20 }: { code: string; width?: number }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={`/flags/${code}.svg`}
      alt=""
      width={width}
      height={Math.round((width * 2) / 3)}
      loading="lazy"
      decoding="async"
      className="shrink-0 rounded-[2px] ring-1 ring-black/10"
    />
  );
}

function Globe() {
  return (
    <svg viewBox="0 0 16 16" className="size-4 shrink-0 text-subtle" fill="none" stroke="currentColor" aria-hidden>
      <circle cx="8" cy="8" r="6.3" />
      <path d="M1.7 8h12.6M8 1.7c2.2 2 2.8 4 2.8 6.3S10.200 12.300 8 14.300C5.800 12.300 5.200 10.300 5.200 8S5.800 3.700 8 1.700Z" />
    </svg>
  );
}

/** "Who can apply": flags with a short summary, or one line per place when `full`. */
export function WhoCanApply({ p, full = false }: { p: { regions: Region[]; places?: string[] }; full?: boolean }) {
  const places = placesOf(p);
  if (full && places.length > 1) {
    return places.map((place) => <WhoCanApply key={place} p={{ regions: [], places: [place] }} />);
  }
  const names = places.map(placeName).join(", ");
  const flags = places.flatMap((x) => placeFlag(x) ?? []).slice(0, 2);
  return (
    <span className="flex items-start gap-2" title={names}>
      <span className="flex h-[1.5em] shrink-0 items-center gap-1">
        {flags.length ? flags.map((code) => <Flag key={code} code={code} />) : <Globe />}
      </span>
      <span className="min-w-0">{placeSummary(places)}</span>
    </span>
  );
}
