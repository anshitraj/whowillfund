"use client";

import { useEffect, useRef, useState } from "react";
import { Reveal } from "../reveal";
import type { Playback } from "./clip";
import { ApplyScene, DomainScene, ProfileScene, type DemoProgram } from "./scenes";
import styles from "./how-it-works.module.css";

const steps = [
  ["Enter your domain", "Share your website or describe what you’re building in a sentence."],
  ["Check your profile", "Review the sector, stage and location we found. Edit any detail to update your matches."],
  ["Compare and apply", "Check funding terms and deadlines, then open the application or prepare a draft."],
];

/** Side by side the steps play in turn; stacked, each one plays as it scrolls into view. */
const SIDE_BY_SIDE = "(min-width: 1024px)";

export function HowItWorks({ programs }: { programs: DemoProgram[] }) {
  const list = useRef<HTMLOListElement>(null);
  /** Stacked steps that are in view and have not played since they came in. */
  const waiting = useRef(new Set<number>());
  const [playing, setPlaying] = useState({ step: -1, run: 0 });
  const [paused, setPaused] = useState(false);
  const [visible, setVisible] = useState(false);

  const play = (step: number) => setPlaying(({ run }) => ({ step, run: run + 1 }));

  useEffect(() => {
    if (!list.current) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const wide = window.matchMedia(SIDE_BY_SIDE);
    // Observe just the demo, so a narrow landscape viewport can trigger it
    // without having to fit the description and the sticky header as well.
    const items = Array.from(list.current.querySelectorAll("[data-demo]"));
    const ratios = items.map(() => 0);
    const queue = waiting.current;
    const io = new IntersectionObserver(
      (entries) => {
        if (motion.matches) return;
        const required = wide.matches ? 0.7 : 0.55;
        for (const entry of entries) {
          const step = items.indexOf(entry.target);
          if (entry.intersectionRatio < required) queue.delete(step);
          else if (ratios[step] < required) queue.add(step);
          ratios[step] = entry.intersectionRatio;
        }
        const next = wide.matches ? 0 : Math.min(...queue);
        setPlaying((now) => {
          const busy = now.step >= 0 && (wide.matches || ratios[now.step] >= required);
          return busy || !queue.size ? now : { step: next, run: now.run + 1 };
        });
        setVisible(ratios.some((ratio) => ratio > 0.2));
      },
      { threshold: [0, 0.2, 0.55, 0.7], rootMargin: "-56px 0px 0px 0px" },
    );
    const observe = () => {
      io.disconnect();
      queue.clear();
      ratios.fill(0);
      if (!motion.matches) items.forEach((item) => io.observe(item));
    };
    const reset = () => {
      setPlaying(({ run }) => ({ step: -1, run }));
      observe();
    };
    observe();
    motion.addEventListener("change", reset);
    wide.addEventListener("change", reset);
    return () => {
      io.disconnect();
      motion.removeEventListener("change", reset);
      wide.removeEventListener("change", reset);
    };
  }, []);

  const end = (step: number) => {
    const queue = waiting.current;
    queue.delete(step);
    if (window.matchMedia(SIDE_BY_SIDE).matches) play((step + 1) % steps.length);
    else if (queue.size) play(Math.min(...queue));
    else setPlaying(({ run }) => ({ step: -1, run }));
  };

  return (
    <section id="how" className="scroll-mt-16 border-t border-line">
      <div className="mx-auto max-w-6xl px-5 py-10 sm:py-20">
        <div className="mb-7 max-sm:mb-3 flex items-center justify-between">
          <h2 className="section-title">How it works</h2>
          <button
            type="button"
            className="flex max-md:min-h-11 items-center gap-2 py-2 text-sm text-muted hover:text-fg motion-reduce:hidden"
            onClick={() => setPaused(!paused)}
          >
            <svg viewBox="0 0 16 16" className="size-3.5" fill="currentColor" aria-hidden>
              <path d={paused ? "M4 2.5v11l9-5.5z" : "M3.5 2.5h3v11h-3zM9.5 2.5h3v11h-3z"} />
            </svg>
            {paused ? "Play" : "Pause"}
            <span className="sr-only"> animation</span>
          </button>
        </div>
        <ol ref={list} className="grid gap-12 max-sm:gap-7 lg:grid-cols-3 lg:gap-6">
          {steps.map(([title, body], index) => {
            const active = playing.step === index;
            const playback: Playback = {
              run: active ? playing.run : 0,
              paused: paused || !visible,
              onEnd: () => end(index),
            };
            return (
              <Reveal key={title} as="li" className={styles.step}>
                <div data-demo="">
                  {index === 0 && <DomainScene playback={playback} />}
                  {index === 1 && <ProfileScene programs={programs} playback={playback} />}
                  {index === 2 && <ApplyScene programs={programs} playback={playback} />}
                </div>
                <div>
                  <h3 className="font-display text-xl max-sm:text-[19px] font-semibold tracking-tight">
                    <button
                      type="button"
                      className="flex items-baseline gap-3 text-left max-md:min-h-11 max-md:items-center motion-reduce:hidden"
                      onClick={() => {
                        setPaused(false);
                        play(index);
                      }}
                    >
                      <span className="font-mono text-sm font-normal text-accent-dark">0{index + 1}</span>
                      {title}
                    </button>
                    <span className="hidden motion-reduce:block">0{index + 1} · {title}</span>
                  </h3>
                  <p className="mt-2 max-md:mt-0 text-[15px] leading-relaxed text-muted">{body}</p>
                </div>
              </Reveal>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
