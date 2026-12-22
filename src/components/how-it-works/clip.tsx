"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import styles from "./how-it-works.module.css";

type Act<S> = {
  set: (patch: Partial<S>) => void;
  wait: (ms: number) => Promise<void>;
  /** Types into a string field of the state, one character at a time. */
  type: (key: keyof S, text: string, each: number) => Promise<void>;
  /** Moves the pointer to [data-target=name] and presses it. x and y are fractions of its box. */
  click: (name: string, x?: number, y?: number) => Promise<void>;
  /** Fades the pointer out, so it never sits on top of a result. */
  leave: () => void;
};

export type ClipScript<S> = (act: Act<S>) => Promise<void>;

export type Playback = {
  /** 0 at rest. A new number plays the clip from the start. */
  run: number;
  paused: boolean;
  onEnd: () => void;
};

/**
 * Plays a short product demo: the scene is drawn from state, and a script
 * changes that state while a pointer presses the real elements. At rest, on the
 * server and with reduced motion it shows `final`, so the result is always readable.
 */
export function Clip<S extends object>({
  initial,
  final,
  script,
  duration,
  playback,
  children,
}: {
  initial: S;
  final: S;
  script: ClipScript<S>;
  /** Total length in ms. The last frame holds until then. */
  duration: number;
  playback: Playback;
  children: (state: S) => React.ReactNode;
}) {
  const { run, paused, onEnd } = playback;
  const [state, setState] = useState(final);
  const stage = useRef<HTMLDivElement>(null);
  const pointer = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLSpanElement>(null);
  const resume = useRef<(() => void) | null>(null);
  const isPaused = useEffectEvent(() => paused);
  const end = useEffectEvent(onEnd);

  useEffect(() => {
    if (!paused) resume.current?.();
  }, [paused]);

  useEffect(() => {
    const box = stage.current;
    const hand = pointer.current;
    const fill = bar.current;
    if (!run || !box || !hand || !fill) return;

    // One clock drives the script and the progress bar, so pausing holds both.
    let clock = 0;
    let last = 0;
    let frame = 0;
    let waiting: { at: number; resume: () => void }[] = [];
    const tick = (now: number) => {
      if (isPaused()) {
        last = frame = 0;
        return;
      }
      if (last) clock += Math.min(now - last, 250);
      last = now;
      fill.style.transform = `scaleX(${Math.min(clock / duration, 1)})`;
      const due = waiting.filter((w) => w.at <= clock);
      waiting = waiting.filter((w) => w.at > clock);
      due.forEach((w) => w.resume());
      frame = requestAnimationFrame(tick);
    };
    resume.current = () => {
      if (!frame) frame = requestAnimationFrame(tick);
    };
    resume.current();

    const wait = (ms: number) => new Promise<void>((resume) => waiting.push({ at: clock + ms, resume }));
    const set = (patch: Partial<S>) => setState((s) => ({ ...s, ...patch }));

    let x = box.clientWidth * 0.8;
    let y = box.clientHeight * 0.86;
    const place = (ms: number) => {
      hand.style.setProperty("--x", `${x}px`);
      hand.style.setProperty("--y", `${y}px`);
      hand.style.setProperty("--travel", `${ms}ms`);
    };
    place(0);

    const act: Act<S> = {
      set,
      wait,
      async type(key, text, each) {
        for (let i = 1; i <= text.length; i++) {
          set({ [key]: text.slice(0, i) } as Partial<S>);
          await wait(each);
        }
      },
      async click(name, fx = 0.5, fy = 0.5) {
        const target = box.querySelector(`[data-target="${name}"]`);
        if (!target) return;
        const from = box.getBoundingClientRect();
        const to = target.getBoundingClientRect();
        // Use local coordinates even when a parent is scaled.
        const zoom = from.width / box.offsetWidth || 1;
        const nextX = (to.left - from.left + to.width * fx) / zoom;
        const nextY = (to.top - from.top + to.height * fy) / zoom;
        const travel = Math.min(720, 320 + Math.hypot(nextX - x, nextY - y) * 1.5);
        x = nextX;
        y = nextY;
        place(travel);
        // Rest on the target for a moment before pressing it.
        await wait(travel + 110);
        hand.dataset.pressed = "";
        target.setAttribute("data-pressed", "");
        await wait(110);
        delete hand.dataset.pressed;
        target.removeAttribute("data-pressed");
      },
      leave() {
        delete hand.dataset.shown;
      },
    };

    const play = async () => {
      await wait(0);
      setState(initial);
      await wait(420);
      hand.dataset.shown = "";
      await wait(180);
      await script(act);
      act.leave();
      await wait(duration - clock);
      end();
    };
    void play();

    return () => {
      cancelAnimationFrame(frame);
      resume.current = null;
      waiting = [];
      delete hand.dataset.shown;
      delete hand.dataset.pressed;
      box.querySelector("[data-target][data-pressed]")?.removeAttribute("data-pressed");
      fill.style.transform = "";
      setState(final);
    };
  }, [run, duration, final, initial, script]);

  return (
    <>
      <div className={styles.stage} ref={stage} aria-hidden>
        {children(state)}
        <div className={styles.pointer} ref={pointer}>
          <div>
            <svg viewBox="0 0 24 24" width="22" height="22">
              <path
                d="M5 3.2v15.6c0 .7.8 1 1.3.5l3.9-4 2.5 5.7c.2.4.6.6 1 .4l1.9-.8c.4-.2.6-.6.4-1l-2.4-5.6h5.5c.7 0 1-.8.5-1.3L6.3 2.7C5.8 2.2 5 2.5 5 3.2Z"
                fill="#151514"
                stroke="white"
                strokeWidth="1.5"
                strokeLinejoin="round"
              />
            </svg>
          </div>
        </div>
      </div>
      <span className={styles.track} aria-hidden>
        <span ref={bar} />
      </span>
    </>
  );
}
