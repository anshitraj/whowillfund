"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

export function MobileNav({ links }: { links: { href: string; label: string }[] }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const [lastPath, setLastPath] = useState(pathname);
  if (pathname !== lastPath) {
    // Close the menu when navigation happens (adjusting state during render, no effect needed).
    setLastPath(pathname);
    setOpen(false);
  }
  useEffect(() => {
    if (!open) return;
    const desktop = window.matchMedia("(min-width: 768px)");
    const close = () => setOpen(false);
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    desktop.addEventListener("change", close);
    window.addEventListener("keydown", escape);
    document.body.style.overflow = "hidden";
    return () => {
      desktop.removeEventListener("change", close);
      window.removeEventListener("keydown", escape);
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <div className="md:hidden">
      <button
        type="button"
        aria-label={open ? "Close menu" : "Open menu"}
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="grid size-11 place-items-center rounded-lg border border-line-strong text-fg"
      >
        <span className="relative block h-3 w-4">
          <span
            className={`absolute left-0 h-px w-4 bg-current transition-transform duration-300 ${open ? "top-1.5 rotate-45" : "top-0"}`}
          />
          <span
            className={`absolute left-0 top-1.5 h-px w-4 bg-current transition-opacity duration-200 ${open ? "opacity-0" : ""}`}
          />
          <span
            className={`absolute left-0 h-px w-4 bg-current transition-transform duration-300 ${open ? "top-1.5 -rotate-45" : "top-3"}`}
          />
        </span>
      </button>
      <div
        inert={!open}
        onClick={() => setOpen(false)}
        className={`fixed inset-x-0 top-16 max-sm:top-14 bottom-0 z-50 overflow-y-auto overscroll-contain bg-bg transition-opacity duration-200 ${
          open ? "pointer-events-auto opacity-100" : "pointer-events-none opacity-0"
        }`}
      >
        <nav className="flex flex-col px-5 pt-4 max-sm:pt-1">
          {links.map((l, i) => (
            <Link
              key={l.href}
              href={l.href}
              className={`border-b border-line py-4 font-display text-2xl max-sm:text-xl tracking-tight transition-[opacity,translate] duration-300 ${
                open ? "translate-y-0 opacity-100" : "translate-y-3 opacity-0"
              }`}
              style={{ transitionDelay: open ? `${35 + i * 30}ms` : "0ms" }}
            >
              {l.label}
            </Link>
          ))}
        </nav>
      </div>
    </div>
  );
}
