"use client";

import { useEffect } from "react";

/**
 * One IntersectionObserver for every [data-reveal] element on the page,
 * including ones added later by client navigation.
 */
export function RevealObserver() {
  useEffect(() => {
    const mobile = matchMedia("(max-width: 767.98px) and (prefers-reduced-motion: no-preference)");
    const seen = new WeakSet<Element>();
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            if (e.target.classList.contains("program-card")) {
              // Keep server-rendered cards visible and leave React's attributes alone.
              if (mobile.matches && e.boundingClientRect.top > 0) {
                e.target.animate(
                  [{ opacity: 0.6, transform: "translateY(12px)" }, { opacity: 1, transform: "none" }],
                  { duration: 360, easing: "cubic-bezier(.2,.7,.2,1)" },
                );
              }
            } else e.target.setAttribute("data-reveal", "shown");
            seen.add(e.target);
            io.unobserve(e.target);
          }
        }
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.08 },
    );
    const observe = (el: Element) => {
      if (!seen.has(el) && (mobile.matches || !el.classList.contains("program-card"))) io.observe(el);
    };
    const selector = '[data-reveal=""],[data-reveal="hidden"],.program-card';
    const scan = () => document.querySelectorAll(selector).forEach(observe);
    scan();
    mobile.addEventListener("change", scan);
    const mo = new MutationObserver((records) => {
      for (const { addedNodes, removedNodes } of records) {
        for (const node of removedNodes) {
          if (!(node instanceof Element)) continue;
          io.unobserve(node);
          node.querySelectorAll(selector).forEach((el) => io.unobserve(el));
        }
        for (const node of addedNodes) {
          if (!(node instanceof Element)) continue;
          if (node.matches(selector)) observe(node);
          node.querySelectorAll(selector).forEach(observe);
        }
      }
    });
    mo.observe(document.body, { childList: true, subtree: true });
    return () => {
      io.disconnect();
      mo.disconnect();
      mobile.removeEventListener("change", scan);
    };
  }, []);
  return (
    <noscript>
      <style>{`[data-reveal]{opacity:1!important;transform:none!important;filter:none!important}`}</style>
    </noscript>
  );
}

/** Convenience wrapper: <Reveal delay={80}>…</Reveal> */
export function Reveal({
  children,
  delay = 0,
  className,
  as: Tag = "div",
}: {
  children: React.ReactNode;
  delay?: number;
  className?: string;
  as?: "div" | "section" | "li" | "article";
}) {
  return (
    <Tag data-reveal="" className={className} style={{ ["--reveal-delay" as string]: `${delay}ms` }}>
      {children}
    </Tag>
  );
}
