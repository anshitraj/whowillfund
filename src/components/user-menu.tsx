"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { LoginCompleted } from "./consent";

type User = { initial: string; image: string | null; method: "primary" | "passkey" };

export function UserMenu() {
  const [user, setUser] = useState<User | null>(null);
  // Signing out leaves the dashboard without a page load, so check again then.
  const onDashboard = usePathname() === "/dashboard";
  useEffect(() => {
    let alive = true;
    fetch("/api/session")
      .then((r) => (r.ok ? r.json() : { user: null }))
      .then((data: { user: User | null }) => alive && setUser(data.user))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [onDashboard]);

  if (!user) {
    return (
      <Link
        href="/login"
        className="inline-flex h-10 items-center gap-2 rounded-lg border border-fg px-4 text-sm font-medium transition-colors hover:bg-fg hover:text-bg max-md:h-11 max-sm:px-3"
      >
        Sign in <span aria-hidden>↗</span>
      </Link>
    );
  }

  return (
    <Link
      href="/dashboard"
      className="flex items-center gap-2 rounded-lg border border-line-strong py-1 pr-3 pl-1 text-sm text-muted transition-colors hover:text-fg max-md:min-h-11 max-sm:size-11 max-sm:justify-center max-sm:p-0"
    >
      <LoginCompleted provider={user.method} />
      {user.image ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={user.image} alt="" className="size-6 rounded-full" referrerPolicy="no-referrer" />
      ) : (
        <span className="grid size-6 place-items-center rounded-full bg-surface-3 text-xs text-fg">{user.initial}</span>
      )}
      <span className="hidden sm:inline">Dashboard</span>
      <span className="sr-only sm:hidden">Dashboard</span>
    </Link>
  );
}
