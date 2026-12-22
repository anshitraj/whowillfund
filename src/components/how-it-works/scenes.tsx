"use client";

import { deadlineLines } from "@/lib/deadline";
import type { ProgramCard } from "@/lib/types";
import { Logo } from "../program-logo";
import { Clip, type ClipScript, type Playback } from "./clip";
import { COMPARED, RANKING } from "./demo-programs";
import styles from "./how-it-works.module.css";

export type DemoProgram = Pick<
  ProgramCard,
  "slug" | "name" | "amount" | "website" | "deadline" | "opensAt" | "cadence" | "status"
>;

const on = (value: boolean) => (value ? "" : undefined);

function Check() {
  return (
    <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="m3 8.5 3.2 3.2L13 4.8" pathLength="1" className={styles.tick} />
    </svg>
  );
}

function AcmeMark({ size = 18 }: { size?: number }) {
  return (
    <svg viewBox="0 0 20 20" width={size} height={size}>
      <rect width="20" height="20" rx="5" fill="#151514" />
      <path d="M5.5 14 10 5.5 14.5 14" fill="none" stroke="white" strokeWidth="2" strokeLinejoin="round" />
    </svg>
  );
}

function Bar({ w }: { w: number }) {
  return <i className={styles.filler} style={{ width: w }} />;
}

/* 1. A domain goes in, and the site is read for the three things we match on. */

type DomainState = { focused: boolean; domain: string; status: "idle" | "reading" | "done"; found: number };

const domainStart: DomainState = { focused: false, domain: "", status: "idle", found: 0 };
const domainEnd: DomainState = { focused: false, domain: "acme.com", status: "done", found: 3 };

const domainScript: ClipScript<DomainState> = async ({ set, wait, type, click, leave }) => {
  await click("domain", 0.45, 0.6);
  set({ focused: true });
  await wait(220);
  await type("domain", "acme.com", 75);
  await wait(160);
  await click("submit", 0.6, 0.62);
  set({ focused: false, status: "reading" });
  await wait(300);
  leave();
  await wait(600);
  set({ found: 1 });
  await wait(380);
  set({ found: 2 });
  await wait(380);
  set({ found: 3 });
  await wait(420);
  set({ status: "done" });
  await wait(300);
};

const FACTS = [
  ["Payments for small shops", "Fintech"],
  ["Raising our pre-seed round", "Pre-seed"],
  ["Built in Bengaluru, India", "India"],
];

export function DomainScene({ playback }: { playback: Playback }) {
  return (
    <Clip initial={domainStart} final={domainEnd} script={domainScript} duration={7000} playback={playback}>
      {(s) => (
        <div className={styles.domain} data-status={s.status}>
          <div className={styles.search} data-focused={on(s.focused)}>
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.55">
              <circle cx="12" cy="12" r="9" />
              <ellipse cx="12" cy="12" rx="4" ry="9" />
              <path d="M3 12h18" />
            </svg>
            <span className={styles.input} data-target="domain">
              {s.domain || !s.focused ? null : <i className={styles.caret} />}
              {s.domain || <em>Enter your domain</em>}
              {s.domain && s.focused ? <i className={styles.caret} /> : null}
            </span>
            <span className={styles.submit} data-target="submit">
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M4 12h16m-7-7 7 7-7 7" />
              </svg>
              <i />
              <Check />
            </span>
          </div>
          <div className={styles.site}>
            <div className={styles.siteNav}>
              <AcmeMark />
              <b>Acme</b>
              <Bar w={26} />
              <Bar w={34} />
            </div>
            {FACTS.map(([text, label], i) => (
              <div key={label} className={styles.fact} data-found={on(s.found > i)}>
                <span>{text}</span>
                <b>{label}</b>
              </div>
            ))}
            <div className={styles.siteFoot}>
              <Bar w={120} />
              <Bar w={72} />
            </div>
            <i className={styles.scan} />
          </div>
        </div>
      )}
    </Clip>
  );
}

/* 2. One detail is corrected, and the matches re-rank because of it. */

type ProfileState = { open: boolean; stage: "Pre-seed" | "Seed" };

const profileStart: ProfileState = { open: false, stage: "Pre-seed" };
const profileEnd: ProfileState = { open: false, stage: "Seed" };

const profileScript: ClipScript<ProfileState> = async ({ set, wait, click }) => {
  await wait(350);
  await click("stage", 0.7, 0.62);
  set({ open: true });
  await wait(420);
  await click("seed", 0.62, 0.6);
  set({ stage: "Seed" });
  await wait(170);
  set({ open: false });
  await wait(1100);
};

function ProgramName({ program }: { program: DemoProgram }) {
  return (
    <>
      <Logo slug={program.slug} name={program.name} url={program.website} size={26} />
      <b>{program.name}</b>
    </>
  );
}

export function ProfileScene({ programs, playback }: { programs: DemoProgram[]; playback: Playback }) {
  const shown = programs.filter((p) => Object.values(RANKING).flat().includes(p.slug));
  return (
    <Clip initial={profileStart} final={profileEnd} script={profileScript} duration={5600} playback={playback}>
      {(s) => {
        const order = RANKING[s.stage].filter((slug) => shown.some((p) => p.slug === slug));
        return (
          <div className={styles.panel}>
            <div className={styles.fields}>
              <div>
                Sector <b>Fintech</b>
              </div>
              <div data-target="stage" data-open={on(s.open)}>
                Stage{" "}
                <b className={styles.swap}>
                  {(["Pre-seed", "Seed"] as const).map((stage) => (
                    <span key={stage} data-on={on(s.stage === stage)}>
                      {stage}
                    </span>
                  ))}
                </b>
                <svg viewBox="0 0 16 16" width="12" height="12">
                  <path d="m3 6 5 5 5-5" fill="none" stroke="currentColor" strokeWidth="1.5" />
                </svg>
              </div>
              <div>
                Based in <b>India</b>
              </div>
              <div className={styles.menu} data-open={on(s.open)}>
                {["Idea", "Pre-seed", "Seed", "Series A"].map((stage) => (
                  <span
                    key={stage}
                    data-target={stage === "Seed" ? "seed" : undefined}
                    data-on={on(s.stage === stage)}
                  >
                    {stage}
                    {s.stage === stage && <Check />}
                  </span>
                ))}
              </div>
            </div>
            <p className={styles.label}>Your matches</p>
            <div className={styles.matches}>
              {shown.map((program) => {
                const rank = order.indexOf(program.slug);
                return (
                  <div
                    key={program.slug}
                    className={styles.match}
                    data-out={on(rank < 0)}
                    style={{ "--rank": rank < 0 ? 3 : rank } as React.CSSProperties}
                  >
                    <ProgramName program={program} />
                    <span>{program.amount.split(" + ")[0]}</span>
                  </div>
                );
              })}
              <div className={styles.match} style={{ "--rank": 3 } as React.CSSProperties}>
                <Bar w={26} />
                <Bar w={92} />
              </div>
            </div>
          </div>
        );
      }}
    </Clip>
  );
}

/* 3. A program is picked from the table, and its application gets a draft. */

type ApplyState = { picked: boolean; draft: "none" | "writing" | "ready"; words: number };

const ANSWER = "Acme helps small shops in India take card and UPI payments from one phone.".split(" ");
const applyStart: ApplyState = { picked: false, draft: "none", words: 0 };
const applyEnd: ApplyState = { picked: true, draft: "ready", words: ANSWER.length };

const applyScript: ClipScript<ApplyState> = async ({ set, wait, click, leave }) => {
  await wait(350);
  await click("pick", 0.42, 0.62);
  set({ picked: true });
  await wait(850);
  await click("draft", 0.8, 0.66);
  set({ draft: "writing" });
  await wait(220);
  leave();
  await wait(300);
  for (let i = 1; i <= ANSWER.length; i++) {
    set({ words: i });
    await wait(85);
  }
  await wait(260);
  set({ draft: "ready" });
  await wait(500);
};

export function ApplyScene({ programs, playback }: { programs: DemoProgram[]; playback: Playback }) {
  const rows = COMPARED.flatMap((slug) => programs.find((p) => p.slug === slug) ?? []);
  const pick = rows.at(-1);
  if (!pick) return null;
  return (
    <Clip initial={applyStart} final={applyEnd} script={applyScript} duration={7600} playback={playback}>
      {(s) => (
        <div className={styles.apply} data-picked={on(s.picked)} data-draft={s.draft}>
          <div className={`${styles.panel} ${styles.table}`}>
            <div className={styles.head}>
              <span>Program</span>
              <span>Funding</span>
            </div>
            {rows.map((program) => (
              <div
                key={program.slug}
                className={styles.row}
                data-target={program === pick ? "pick" : undefined}
                data-on={on(program === pick && s.picked)}
              >
                <ProgramName program={program} />
                <span>{program.amount}</span>
              </div>
            ))}
            <div className={styles.row}>
              <Bar w={26} />
              <Bar w={92} />
            </div>
          </div>
          <div className={styles.sheet}>
            <div className={styles.sheetHead}>
              <Logo slug={pick.slug} name={pick.name} url={pick.website} size={34} />
              <b>{pick.name}</b>
            </div>
            <dl className={styles.terms}>
              <div>
                <dt>Funding</dt>
                <dd>{pick.amount}</dd>
              </div>
              <div>
                <dt>Deadline</dt>
                <dd>{deadlineLines(pick, null).main}</dd>
              </div>
            </dl>
            <div className={styles.actions}>
              <span className={styles.draftButton} data-target="draft">
                <span data-on={on(s.draft === "none")}>Prepare draft</span>
                <span data-on={on(s.draft === "writing")}>
                  <i /> Writing
                </span>
                <span data-on={on(s.draft === "ready")}>
                  {s.draft === "ready" && <Check />} Draft ready
                </span>
              </span>
              <span className={styles.applyButton}>Apply now ↗</span>
            </div>
            <div className={styles.answer}>
              <b>What does your company do?</b>
              <p>
                {ANSWER.map((word, i) => (
                  <span key={i} data-on={on(i < s.words)}>
                    {word}{" "}
                  </span>
                ))}
              </p>
            </div>
          </div>
        </div>
      )}
    </Clip>
  );
}
