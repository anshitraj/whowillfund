import Link from "next/link";
import { AUTHOR, GITHUB_PATH } from "@/lib/brand";
import { SITE } from "@/lib/site";
import { CookieSettingsLink } from "./consent";
import { Wordmark } from "./wordmark";

const COLS = [
  {
    title: "Funding",
    links: [
      { href: "/funding/startup-grants", label: "Grants" },
      { href: "/funding/startup-fellowships", label: "Fellowships" },
      { href: "/funding/startup-accelerators", label: "Accelerators" },
      { href: "/funding/vc-funds", label: "VC funds" },
      { href: "/countries", label: "Countries" },
      { href: "/deadlines", label: "Deadlines" },
    ],
  },
  {
    title: "Product",
    links: [
      { href: "/", label: "Match my startup" },
      { href: "/idea", label: "No website yet" },
      { href: "/pricing", label: "Auto-apply" },
      { href: "/#faq", label: "FAQ" },
    ],
  },
  {
    title: "Sectors",
    links: [
      { href: "/funding/ai", label: "AI" },
      { href: "/funding/web3", label: "Web3" },
      { href: "/funding/climate", label: "Climate" },
      { href: "/funding/open-source", label: "Open source" },
      { href: "/funding", label: "All topics" },
    ],
  },
];

export function Footer() {
  return (
    <footer className="border-t border-line">
      <div className="mx-auto grid max-w-6xl grid-cols-2 max-sm:grid-cols-[auto_auto_auto] gap-8 px-5 py-14 max-sm:gap-x-6 max-sm:gap-y-7 max-sm:py-8 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div className="col-span-2 max-sm:col-span-3 space-y-3 md:col-span-1">
          <Wordmark />
          <p className="max-w-xs text-sm leading-relaxed text-muted">
            Startup funding by sector, stage and location.
          </p>
          <a
            href={`mailto:${SITE.supportEmail}`}
            className="inline-flex items-center gap-2 py-1 text-sm text-fg underline-offset-4 hover:underline"
          >
            <svg
              viewBox="0 0 24 24" className="size-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.8"
              strokeLinecap="round" strokeLinejoin="round" aria-hidden
            >
              <rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3.5 7 8.5 6 8.5-6" />
            </svg>
            <span><span className="sr-only">Email us: </span>{SITE.supportEmail}</span>
          </a>
        </div>
        {COLS.map((c) => (
          <div key={c.title}>
            <h3 className="mb-3 text-sm font-medium max-sm:mb-1.5 text-fg">{c.title}</h3>
            <ul className="space-y-2 max-sm:space-y-0">
              {c.links.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="text-sm text-muted transition-colors hover:text-fg max-sm:inline-block max-sm:py-1 max-sm:text-[13px]">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="mx-auto flex max-w-6xl flex-col gap-2 border-t border-line px-5 py-6 text-xs max-sm:py-4 text-subtle sm:flex-row sm:justify-between">
        <span>
          © {SITE.name}. Program details change — always confirm on the official site before applying.
        </span>
        <span className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <span>Not affiliated with the programs listed.</span>
          <Link href="/terms" className="hover:text-fg">Terms</Link>
          <Link href="/privacy" className="hover:text-fg">Privacy</Link>
          <Link href="/refund" className="hover:text-fg">Refunds</Link>
          <Link href="/contact" className="hover:text-fg">Contact support</Link>
          <CookieSettingsLink className="transition-colors hover:text-fg" />
        </span>
      </div>
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-x-8 gap-y-1 px-5 pb-8 max-sm:gap-x-5 max-sm:pb-4">
        <a
          href={AUTHOR.github} target="_blank" rel="noopener"
          className="inline-flex items-center gap-2 py-2 text-sm text-muted max-sm:text-[13px] transition-colors hover:text-fg"
        >
          <svg viewBox="0 0 24 24" className="size-4" fill="currentColor" aria-hidden><path d={GITHUB_PATH} /></svg>
          <span>Built by {AUTHOR.name}<span className="sr-only"> on GitHub</span></span>
        </a>
      </div>
    </footer>
  );
}
