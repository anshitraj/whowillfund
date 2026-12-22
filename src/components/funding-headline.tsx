"use client";

import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { ProgramCard } from "@/lib/types";
import { Logo } from "./program-logo";

type Highlight = Pick<ProgramCard, "slug" | "name" | "amount" | "website">;

// Keep the currency and the rest of the sentence in place while the digits roll.
function FundingAmount({ amount }: { amount: string }) {
  const short = amount.replace(/^Up to /, "").split(" over ")[0];
  const parts = /^\$(\d{1,3})([KM])$/.exec(short);
  if (!parts) return <span>{short}</span>;
  const [, digits, unit] = parts;
  return (
    <span className="hero-amount">
      $
      {[2, 1, 0].map((place) => {
        const digit = digits.at(-place - 1);
        return (
          <span className="hero-digit" key={place} data-empty={!digit}>
            <span style={{ transform: `translateY(-${Number(digit ?? 0) * 10}%)`, transitionDelay: `${place * 32}ms` }}>
              {Array.from("0123456789", (n) => (
                <span key={n} data-glyph={n} />
              ))}
            </span>
          </span>
        );
      })}
      <span className="hero-unit">
        <span style={{ transform: unit === "K" ? "translateY(0)" : "translateY(-50%)" }}>
          <span data-glyph="K" />
          <span data-glyph="M" />
        </span>
      </span>
    </span>
  );
}

export function FundingHeadline({ programs }: { programs: Highlight[] }) {
  const [index, setIndex] = useState(0);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const count = programs.length;
  const current = programs[index % count];
  const provider = useRef<HTMLAnchorElement>(null);
  const previous = useRef(0);

  // Use a transform on narrow screens so the rolling digits never compete
  // with a second layout animation while the provider changes.
  useLayoutEffect(() => {
    const link = provider.current;
    if (!link) return;
    const before = link.children[previous.current];
    const after = link.children[index % count];
    previous.current = index % count;
    if (!before || before === after || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const oldWidth = before.getBoundingClientRect().width;
    const newWidth = after.getBoundingClientRect().width;
    const mobile = window.matchMedia("(max-width: 767.98px)").matches;
    const easing = "cubic-bezier(0.23, 1, 0.32, 1)";
    if (mobile) {
      const transitions = [link.previousElementSibling, link].map((element) => element?.animate(
        [{ transform: `translateX(${(newWidth - oldWidth) / 2}px)` }, { transform: "none" }],
        { duration: 300, easing },
      ));
      return () => transitions.forEach((t) => t?.cancel());
    }
    const transition = link.animate([{ width: `${oldWidth}px` }, { width: `${newWidth}px` }], { duration: 240, easing });
    return () => transition.cancel();
  }, [count, index]);

  useEffect(() => {
    if (count < 2 || hovered || focused) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const link = provider.current;
    if (!link) return;
    let timer: number | undefined;
    let visible = false;
    const sync = () => {
      window.clearInterval(timer);
      if (visible && !document.hidden && !motion.matches)
        timer = window.setInterval(() => setIndex((i) => (i + 1) % count), 3000);
    };
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    });
    observer.observe(link);
    motion.addEventListener("change", sync);
    document.addEventListener("visibilitychange", sync);
    return () => {
      window.clearInterval(timer);
      observer.disconnect();
      motion.removeEventListener("change", sync);
      document.removeEventListener("visibilitychange", sync);
    };
  }, [count, hovered, focused]);

  if (!count) return <h1 className="hero-title font-display">Find funding for your startup</h1>;

  return (
    <h1 className="hero-title animate-fade-up font-display">
      <span className="sr-only">
        {current.slug === "z-fellows" ? "Optional " : ""}
        {current.amount} in startup funding from{" "}
      </span>
      <span className="hero-funding-line" aria-hidden="true">
        Up to <FundingAmount amount={current.amount} /> in <span className="hidden md:inline">startup </span>funding
      </span>
      <span className="hero-provider-line">
        <span aria-hidden="true">from</span>
        <Link
          ref={provider}
          href={`/p/${current.slug}`}
          onMouseEnter={() => setHovered(true)}
          onMouseLeave={() => setHovered(false)}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          className="hero-provider text-[#303033] hover:text-fg"
        >
          {programs.map(({ slug, website, name }) => (
            <span key={slug} className="hero-provider-item" aria-hidden={slug !== current.slug}>
              <span className="hero-logo">
                {slug === "z-fellows" ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src="/marks/z-fellows-icon.png" width={32} height={32} alt="" />
                ) : (
                  <Logo url={website} slug={slug} name={name} size={72} />
                )}
              </span>
              {name}
            </span>
          ))}
        </Link>
      </span>
    </h1>
  );
}
