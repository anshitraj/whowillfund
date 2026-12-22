"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type SyntheticEvent } from "react";
import type { PlaybookPage } from "@/lib/playbook";

const pageUrl = (page: number, attempt = 0) => `/api/playbook/${page}${attempt ? `?retry=${attempt}` : ""}`;
// The book opens like a printed one: the cover alone, then pages 2 and 3, 4 and 5…
const spreadStart = (page: number) => (page > 1 && page % 2 ? page - 1 : page);
const stop = (e: SyntheticEvent) => e.preventDefault();

export function Reader({ title, chapters, pages }: { title: string; chapters: [string, number][]; pages: PlaybookPage[] }) {
  const last = pages.length;
  const [page, setPage] = useState(1);
  const [wide, setWide] = useState(false);
  const [zoom, setZoom] = useState(false);
  const top = useRef<HTMLDivElement>(null);
  const sheet = useRef<HTMLDivElement>(null);

  const first = wide ? spreadStart(page) : page;
  const end = wide && first > 1 ? Math.min(first + 1, last) : first;

  const go = useCallback((to: number) => {
    const target = Math.min(Math.max(to, 1), last);
    setPage(target);
    window.history.replaceState(window.history.state, "", `#page-${target}`);
    top.current?.scrollIntoView({ block: "start", behavior: "instant" });
  }, [last]);

  useEffect(() => {
    const media = window.matchMedia("(min-width: 1024px)");
    const sync = () => setWide(media.matches);
    const open = () => {
      const saved = Number(/^#page-(\d+)$/.exec(window.location.hash)?.[1]);
      if (saved >= 1 && saved <= last) setPage(saved);
    };
    sync();
    open();
    media.addEventListener("change", sync);
    window.addEventListener("hashchange", open);
    return () => {
      media.removeEventListener("change", sync);
      window.removeEventListener("hashchange", open);
    };
  }, [last]);

  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (e.altKey || e.ctrlKey || e.metaKey || (e.target as HTMLElement).closest("select, input, textarea")) return;
      if (e.key === "ArrowRight" && end < last) go(end + 1);
      if (e.key === "ArrowLeft" && first > 1) go(first - 1);
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [end, first, go, last]);

  // Zoomed pages start at the text, past the empty margin.
  useEffect(() => {
    if (sheet.current) sheet.current.scrollLeft = zoom ? sheet.current.clientWidth * 0.17 : 0;
  }, [zoom, first]);

  // Loads what comes next, so turning the page is instant.
  useEffect(() => {
    for (const next of [end + 1, end + 2]) if (next <= last) new Image().src = pageUrl(next);
  }, [end, last]);

  const chapter = chapters.findLast(([, start]) => start <= page)?.[1] ?? 1;
  const arrow = "action min-w-0 bg-bg disabled:opacity-35 max-sm:min-h-11 max-sm:px-4 max-sm:text-sm";

  return (
    <div ref={top} className="min-h-dvh scroll-mt-16 bg-surface-2 select-none [-webkit-touch-callout:none] print:hidden" onContextMenu={stop} onDragStart={stop}>
      <div className="border-b border-line bg-bg">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-5 gap-y-2 px-5 py-3">
          <Link href="/dashboard" className="text-sm text-muted hover:text-fg">← Dashboard</Link>
          <h1 className="font-display text-lg font-medium tracking-tight">{title}</h1>
          <label className="ml-auto max-sm:ml-0 max-sm:w-full">
            <span className="sr-only">Go to chapter</span>
            <select value={chapter} onChange={(e) => go(Number(e.target.value))}
              className="h-10 w-full max-w-sm truncate rounded-lg border border-line-strong bg-bg px-3 text-sm max-sm:max-w-none">
              <option value={1}>Cover and contents</option>
              {chapters.map(([name, start], i) => <option key={start} value={start}>{i + 1}. {name}</option>)}
            </select>
          </label>
        </div>
      </div>

      <div ref={sheet} className={`mx-auto max-w-[1240px] py-8 max-sm:py-4 ${zoom ? "overflow-x-auto" : "overflow-hidden"} lg:overflow-visible lg:px-5`}>
        <div className={`mx-auto flex justify-center ${zoom ? "w-[190%] lg:w-full" : first > 1 ? "w-full max-sm:-ml-[8%] max-sm:w-[116%]" : "w-full"}`}>
          {pages.slice(first - 1, end).map((p) => (
            <Page key={p.page} data={p} onGo={go} side={!wide || first === 1 ? "single" : p.page === first ? "left" : "right"} />
          ))}
        </div>
      </div>

      <nav aria-label="Pages" className="sticky bottom-0 border-t border-line bg-bg/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-5 py-2.5">
          <button type="button" className={arrow} disabled={first === 1} onClick={() => go(first - 1)}>← Back</button>
          <div className="flex items-center gap-4 text-sm text-muted">
            <span aria-live="polite" className="whitespace-nowrap">{end > first ? `Pages ${first}–${end}` : `Page ${first}`} of {last}</span>
            <button type="button" aria-pressed={zoom} onClick={() => setZoom(!zoom)} className="py-2 text-fg underline underline-offset-4 lg:hidden">
              {zoom ? "Fit" : "Zoom"}
            </button>
          </div>
          <button type="button" className={arrow} disabled={end === last} onClick={() => go(end + 1)}>Next →</button>
        </div>
      </nav>
    </div>
  );
}

const SHAPE = {
  single: "mx-auto max-w-[680px] sm:rounded",
  left: "rounded-l",
  right: "rounded-r",
};

function Page({ data, side, onGo }: { data: PlaybookPage; side: keyof typeof SHAPE; onGo: (page: number) => void }) {
  const [attempt, setAttempt] = useState(0);
  const [failed, setFailed] = useState(false);
  return (
    <div className={`relative aspect-[1400/1980] w-full min-w-0 flex-1 overflow-hidden bg-white shadow-[0_1px_2px_#15151414,0_18px_50px_-24px_#15151440] ${SHAPE[side]}`}>
      {failed ? (
        <div role="alert" className="absolute inset-0 grid place-content-center gap-3 p-6 text-center text-sm text-muted">
          Page {data.page} didn’t load.
          <button type="button" className="action" onClick={() => { setAttempt(attempt + 1); setFailed(false); }}>Try again</button>
        </div>
      ) : (
        // The page needs the reader's own session, so it can't go through the image optimizer.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={pageUrl(data.page, attempt)} alt={`Page ${data.page}. ${data.text}`} width={1400} height={1980}
          draggable={false} onError={() => setFailed(true)} className="size-full text-transparent" />
      )}
      {data.links.map(([target, left, top, width, height], i) => {
        const style = { left: left + "%", top: top + "%", width: width + "%", height: height + "%" };
        const spot = "absolute rounded-sm hover:bg-accent/15";
        return typeof target === "number"
          ? <button key={i} type="button" aria-label={`Go to page ${target}`} className={spot} style={style} onClick={() => onGo(target)} />
          : <a key={i} href={target} target="_blank" rel="noopener" aria-label={`Open ${target}`} className={spot} style={style} />;
      })}
      {side === "left" && <span aria-hidden className="pointer-events-none absolute inset-y-0 right-0 w-10 bg-linear-to-l from-black/10 to-transparent" />}
      {side === "right" && <span aria-hidden className="pointer-events-none absolute inset-y-0 left-0 w-10 bg-linear-to-r from-black/10 to-transparent" />}
    </div>
  );
}
