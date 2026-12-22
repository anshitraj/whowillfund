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
      <div className="mx-auto grid max-w-6xl grid-cols-2 gap-8 px-5 py-14 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div className="col-span-2 space-y-3 md:col-span-1">
          <Wordmark />
          <p className="max-w-xs text-sm leading-relaxed text-muted">
            Startup funding by sector, stage and location.
          </p>
        </div>
        {COLS.map((c) => (
          <div key={c.title}>
            <h3 className="mb-3 text-sm font-medium text-fg">{c.title}</h3>
            <ul className="space-y-2">
              {c.links.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="text-sm text-muted transition-colors hover:text-fg">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="mx-auto flex max-w-6xl flex-col gap-2 border-t border-line px-5 py-6 text-xs text-subtle sm:flex-row sm:justify-between">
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
      <div className="mx-auto flex max-w-6xl justify-center px-5 pb-8">
        <a
          href={AUTHOR.github} target="_blank" rel="noopener"
          className="inline-flex items-center gap-2 py-2 text-sm text-muted transition-colors hover:text-fg"
        >
          <svg viewBox="0 0 24 24" className="size-4" fill="currentColor" aria-hidden><path d={GITHUB_PATH} /></svg>
          <span>Built by {AUTHOR.name}<span className="sr-only"> on GitHub</span></span>
        </a>
      </div>
    </footer>
  );
}
