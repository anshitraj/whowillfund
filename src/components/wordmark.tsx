import Link from "next/link";
import { SITE } from "@/lib/site";

export function Mark({ className = "size-6" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={`text-accent ${className}`} aria-hidden>
      <g fill="currentColor">
        <path d="M2 3h29l-5 7H2z" />
        <path d="M2 13h21l-5 7H2z" />
        <path d="M2 23h13l-5 7H2z" />
      </g>
    </svg>
  );
}

export function Wordmark({ size = "md" }: { size?: "md" | "xl" }) {
  if (size === "xl") {
    return (
      <span className="font-display inline-flex items-center gap-3 text-[56px] leading-none font-medium tracking-[-0.03em] sm:text-[84px]">
        <Mark className="size-12 sm:size-[72px]" />
        {SITE.name}
      </span>
    );
  }
  return (
    <Link href="/" className="font-display inline-flex w-fit items-center gap-2 text-[19px] font-semibold whitespace-nowrap sm:text-[23px] tracking-[-0.045em]">
      <Mark className="size-6 sm:size-7" />
      {SITE.name}
    </Link>
  );
}
