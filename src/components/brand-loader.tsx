"use client";

import { useLayoutEffect, useRef } from "react";
import { SITE } from "@/lib/site";
import { Mark } from "./wordmark";
import styles from "./brand-loader.module.css";

export function BrandIntro() {
  const intro = useRef<HTMLDivElement>(null);
  const checked = useRef(false);
  useLayoutEffect(() => {
    const node = intro.current;
    if (!node || checked.current) return;
    checked.current = true;
    try {
      if (sessionStorage.getItem("fs:intro")) node.hidden = true;
      else sessionStorage.setItem("fs:intro", "1");
    } catch {
      // The CSS animation ends on its own even without storage or JavaScript.
    }
  }, []);

  return (
    <div ref={intro} aria-hidden="true" className={styles.intro}>
      <div className="inline-flex items-center gap-2.5 font-display text-[40px] font-semibold leading-none tracking-[-0.05em] sm:text-5xl">
        <Mark className="size-[1.15em]" />
        <span>{SITE.name}</span>
      </div>
    </div>
  );
}

export function MatchLoader({ domain, total }: { domain?: string | null; total: number }) {
  return (
    <div role="status" className="mx-auto flex min-h-[58svh] max-w-xl flex-col items-center justify-center px-5 text-center">
      <Mark className={`${styles.pulse} size-14`} />
      <p className="mt-6 max-w-full font-display text-2xl font-medium tracking-tight wrap-anywhere sm:text-3xl">
        Finding matches{domain ? ` for ${domain}` : ""}
      </p>
      <p className="mt-2 text-sm text-muted">Checking sector, stage and location across {total} programs.</p>
    </div>
  );
}
