"use client";

import { useState } from "react";
import { Reveal } from "./reveal";
import styles from "./how-it-works.module.css";

const steps = [
  ["Enter your domain", "Share your website or describe what you’re building in a sentence."],
  ["Check your profile", "Review the sector, stage and location we found. Edit any detail to update your matches."],
  ["Compare and apply", "Check funding terms and deadlines, then open the application or prepare a draft."],
];

export function HowItWorks() {
  const [run, setRun] = useState(0);
  return (
    <section id="how" className="scroll-mt-16 border-t border-line">
      <div className="mx-auto max-w-6xl px-5 py-16 sm:py-20">
        <div className="mb-7 flex items-center justify-between">
          <h2 className="section-title">How it works</h2>
          <button
            className="py-2 text-sm text-muted hover:text-fg motion-reduce:hidden"
            onClick={() => setRun(run + 1)}
          >
            ↻ Replay
          </button>
        </div>
        <ol key={run} className="grid gap-8 md:grid-cols-3 md:gap-6">
          {steps.map(([title, body], index) => (
            <Reveal key={title} as="li" className={styles.step}>
              <div className={styles.scene} aria-hidden>
                {index === 0 && (
                  <div className={styles.bar}>
                    <span className={styles.typing}>acme.com</span>
                    <span className={styles.arrow}>→</span>
                  </div>
                )}
                {index === 1 && (
                  <div className={styles.sheet}>
                    {["Sector", "Stage", "Location"].map((key, i) => (
                      <div key={key}>
                        {key}
                        <b>{["Fintech", "Pre-seed", "India"][i]}</b>
                      </div>
                    ))}
                  </div>
                )}
                {index === 2 && (
                  <div className={styles.sheet}>
                    {["Y Combinator", "Z Fellows", "Hustle Fund"].map((label) => (
                      <div key={label}>
                        <b>{label}</b>
                        <span className="text-grant">✓</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              <h3 className="mt-5 flex items-baseline gap-3 font-display text-xl font-semibold tracking-tight">
                <span className="font-mono text-sm font-normal text-accent-dark">0{index + 1}</span>
                {title}
              </h3>
              <p className="mt-2 text-[15px] leading-relaxed text-muted">{body}</p>
            </Reveal>
          ))}
        </ol>
      </div>
    </section>
  );
}
