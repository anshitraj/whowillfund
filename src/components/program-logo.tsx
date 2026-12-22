"use client";

import { useState } from "react";

export function Logo({ url, size = 40, slug, name }: { url: string; size?: number; slug?: string; name?: string }) {
  const [failed, setFailed] = useState("");
  let host = "";
  try {
    host = new URL(url).hostname.replace(/^www\./, "");
  } catch {}
  const source = `https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=64`;
  const label = (name || host || "?").charAt(0).toUpperCase();

  return (
    <span
      aria-hidden
      className="grid shrink-0 place-items-center overflow-hidden rounded-xl bg-bg font-display font-semibold text-fg ring-1 ring-black/10"
      style={{ width: size, height: size, fontSize: size * 0.48 }}
    >
      {slug === "y-combinator" ? (
        <svg viewBox="0 0 40 40" width={size} height={size}>
          <path fill="#ff641b" d="M0 0h40v40H0z" />
          <path d="m12 9 8 13 8-13M20 22v10" fill="none" stroke="white" strokeWidth="3" />
        </svg>
      ) : slug === "eic-accelerator" ? (
        <svg viewBox="0 0 40 40" width={size} height={size}>
          <path fill="#1547ad" d="M0 0h40v40H0z" />
          {Array.from({ length: 12 }, (_, i) => (
            <path
              key={i}
              transform={`rotate(${i * 30} 20 20)`}
              fill="#ffda35"
              d="M20 5.7l.6 1.7h1.8L21 8.5l.5 1.7-1.5-1-1.5 1 .5-1.7-1.4-1.1h1.8z"
            />
          ))}
        </svg>
      ) : slug === "thiel-fellowship" || slug === "a16z-speedrun" || slug === "z-fellows" || slug === "techstars" ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={`/marks/${slug}.png`} alt="" width={size} height={size} />
      ) : !host || failed === source ? (
        label
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={source}
          alt=""
          width={Math.round(size * 0.64)}
          height={Math.round(size * 0.64)}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setFailed(source)}
        />
      )}
    </span>
  );
}
