import Link from "next/link";
import { connection } from "next/server";
import { auth } from "@/auth";
import { LoginCompleted } from "./consent";

export async function UserMenu() {
  await connection();
  const session = await auth().catch(() => null);
  const user = session?.user;

  if (!user) {
    return (
      <Link
        href="/login"
        className="inline-flex h-10 items-center gap-2 rounded-lg border border-fg px-4 text-sm font-medium transition-colors hover:bg-fg hover:text-bg"
      >
        Sign in <span aria-hidden>↗</span>
      </Link>
    );
  }

  const initial = (user.name ?? user.email ?? "?").charAt(0).toUpperCase();
  return (
    <Link
      href="/dashboard"
      className="flex items-center gap-2 rounded-lg border border-line-strong py-1 pr-3 pl-1 text-sm text-muted transition-colors hover:text-fg"
    >
      <LoginCompleted provider={session.method} />
      {user.image ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={user.image} alt="" className="size-6 rounded-full" referrerPolicy="no-referrer" />
      ) : (
        <span className="grid size-6 place-items-center rounded-full bg-surface-3 text-xs text-fg">{initial}</span>
      )}
      <span className="hidden sm:inline">Dashboard</span>
    </Link>
  );
}
