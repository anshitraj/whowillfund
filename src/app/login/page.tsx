import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { auth, authConfigured } from "@/auth";
import { LoginButtons } from "./login-buttons";
import { Lettering } from "@/components/wordmark";
import { SITE } from "@/lib/site";
import Link from "next/link";

export const metadata: Metadata = { title: "Sign in", robots: { index: false } };

function safeNext(v: string | string[] | undefined) {
  const s = Array.isArray(v) ? v[0] : v;
  if (!s || !s.startsWith("/") || s.startsWith("//") || s.includes("\\")) return "/dashboard";
  const path = URL.parse(s, "https://fundscout.invalid");
  return path?.origin === "https://fundscout.invalid" ? s : "/dashboard";
}

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <div className="mx-auto flex max-w-sm flex-col items-center px-5 pt-10 pb-20 text-center sm:pt-16">
      <Lettering className="animate-fade-up h-8" />
      <h1 className="animate-fade-up mt-6 font-display text-3xl font-medium tracking-tight" style={{ animationDelay: "60ms" }}>
        Sign in to {SITE.name}
      </h1>
      <p className="animate-fade-up mt-2 text-sm text-muted" style={{ animationDelay: "100ms" }}>
        Keep your drafts and applications together.
      </p>
      <div className="animate-fade-up mt-8 w-full" style={{ animationDelay: "140ms" }}>
        <Suspense fallback={<div className="skeleton h-72 rounded-lg" />}>
          <LoginForm searchParams={searchParams} />
        </Suspense>
      </div>
      <p className="mt-6 text-xs leading-relaxed text-muted">
        By signing in you agree to the <Link href="/terms" className="underline">terms</Link>. Read our{" "}
        <Link href="/privacy" className="underline">privacy policy</Link>.
      </p>
    </div>
  );
}

async function LoginForm({ searchParams }: { searchParams: PageProps<"/login">["searchParams"] }) {
  await connection();
  const sp = await searchParams;
  const next = safeNext(sp.next);
  const session = await auth().catch(() => null);
  if (session?.user) redirect(next);

  if (!authConfigured()) {
    return (
      <div className="rounded-xl border border-fellowship/30 bg-fellowship/5 p-4 text-left text-sm text-muted">
        Sign-in isn&apos;t configured yet. Set <code className="font-mono text-fg">NEON_AUTH_BASE_URL</code> and{" "}
        <code className="font-mono text-fg">NEON_AUTH_COOKIE_SECRET</code> in your environment.
      </div>
    );
  }

  return <LoginButtons next={next} />;
}
