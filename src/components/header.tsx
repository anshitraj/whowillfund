import Link from "next/link";
import { Suspense } from "react";
import { MobileNav } from "./mobile-nav";
import { UserMenu } from "./user-menu";
import { Wordmark } from "./wordmark";

const NAV = [
  { href: "/programs", label: "Programs" },
  { href: "/countries", label: "Countries" },
  { href: "/#how", label: "How it works" },
  { href: "/pricing", label: "Pricing" },
  { href: "/#faq", label: "FAQ" },
];

export function Header() {
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-bg">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5 md:grid md:grid-cols-[1fr_auto_1fr]">
        <Wordmark />
        <nav className="hidden items-center gap-1 md:flex">
          {NAV.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              className="rounded-md px-3 py-1.5 text-sm text-muted transition-colors hover:text-accent-dark"
            >
              {n.label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center justify-end gap-2">
          <Suspense fallback={<div className="h-8 w-[74px] rounded-lg bg-surface-3" />}>
            <UserMenu />
          </Suspense>
          <MobileNav links={NAV} />
        </div>
      </div>
    </header>
  );
}
