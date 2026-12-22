import Link from "next/link";
import { PLAYBOOK } from "@/lib/playbook";

/** The free ebook on the dashboard. The whole card opens the reader. */
export function PlaybookCard() {
  return (
    <Link href="/playbook" className="group mt-5 flex items-center gap-6 overflow-hidden rounded-xl border border-line bg-surface-2 p-5 hover:border-line-strong max-sm:gap-4 max-sm:p-4">
      <span className="shrink-0 perspective-[700px]">
        <span className="relative block w-24 origin-left rounded-r-[5px] rounded-l-[2px] shadow-[3px_0_0_-1px_#fff,4px_0_0_-1px_#c7c8c6,0_14px_24px_-10px_#15151480] motion-safe:transition-transform motion-safe:duration-300 motion-safe:group-hover:-rotate-y-24 max-sm:w-20">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={PLAYBOOK.cover} alt="" width={440} height={624} className="block h-auto w-full rounded-r-[5px] rounded-l-[2px]" />
          <span aria-hidden className="absolute inset-y-0 left-0 w-2.5 rounded-l-[2px] bg-linear-to-r from-white/25 via-black/30 to-transparent" />
        </span>
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-xs text-subtle">Free ebook · {PLAYBOOK.pages} pages</span>
        <span className="mt-1 block font-display text-xl font-medium tracking-tight">{PLAYBOOK.title}</span>
        <span className="mt-1 block text-sm leading-relaxed text-muted">{PLAYBOOK.subtitle}</span>
        <span className="mt-3 inline-block text-sm font-medium underline underline-offset-4">Read the book <span aria-hidden>→</span></span>
      </span>
    </Link>
  );
}
