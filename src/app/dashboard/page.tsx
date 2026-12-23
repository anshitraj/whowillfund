import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { auth, signOut } from "@/auth";
import { Logo } from "@/components/program-card";
import { getApplicationAccess } from "@/lib/application-access";
import { FREE_MONTHLY } from "@/lib/credit-packs";
import { getSql } from "@/lib/db";
import { getAllPrograms } from "@/lib/programs";
import { programId } from "@/lib/program-identity";
import { statusLabel } from "@/lib/application-status";
import { CompanyProfile, PaymentRefresh } from "@/components/company-profile";
import { getCompanyProfile } from "@/lib/company-profile";
import { PasskeySettings } from "@/components/passkeys";
import { AlertSettings } from "@/components/alert-settings";
import { PlaybookCard } from "@/components/playbook-card";
import { alertPreference } from "@/lib/alerts";

export const metadata: Metadata = { title: "Dashboard", robots: { index: false } };

export default function DashboardPage({ searchParams }: PageProps<"/dashboard">) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-5xl px-5 pt-12">
          <div className="skeleton h-9 w-48 rounded" />
          <div className="skeleton mt-8 h-64 rounded-2xl" />
        </div>
      }
    >
      <Dashboard searchParams={searchParams} />
    </Suspense>
  );
}

async function Dashboard({ searchParams }: Pick<PageProps<"/dashboard">, "searchParams">) {
  await connection();
  const [session, query] = await Promise.all([auth().catch(() => null), searchParams]);
  const email = session?.user?.email;
  const returning = query.checkout === "return";
  if (!email) redirect(`/login?next=${encodeURIComponent(returning ? "/dashboard?checkout=return" : "/dashboard")}`);

  const sql = getSql();
  const [access, programs, rawRows, keys, company, alerts] = await Promise.all([
    getApplicationAccess(email),
    getAllPrograms(),
    sql
      ? sql`select program_slug, status, updated_at from applications
            where lower(user_email) = ${email.trim().toLowerCase()} order by updated_at desc`.catch(() => null)
      : null,
    sql && session.method === "primary"
      ? sql`select 1 from fundscout_passkeys where user_id = ${session.user.id} limit 1`.catch(() => null)
      : null,
    getCompanyProfile(email).catch(() => null),
    alertPreference(email).catch(() => null),
  ]);
  const rows = (rawRows ?? []) as { program_slug: string; status: string; updated_at: string }[];
  const bySlug = new Map(programs.map((p) => [p.slug, p]));
  const paid = access.limit > 0 || access.credits > 0;
  const twiceWeekly = access.lifetime || access.monthly;
  const alertsOn = alerts ? alerts.enabled && (twiceWeekly || alerts.optedIn) : twiceWeekly;
  const needsPlan = access.available && !access.allowed && !access.limit;
  const plan = access.lifetime ? "Lifetime" : access.pro ? "Legacy Pro" : access.monthly ? "Pro (monthly)" : null;

  return (
    <div className="mx-auto max-w-5xl px-5 pt-12 pb-24">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-[32px] font-medium tracking-tight">Dashboard</h1>
          <p className="mt-1 text-sm wrap-anywhere text-muted">{email}</p>
        </div>
        <form
          action={async () => {
            "use server";
            await signOut();
            redirect("/");
          }}
        >
          <button className="rounded-lg border border-line-strong px-4 py-1.5 text-sm text-muted hover:text-fg">
            Sign out
          </button>
        </form>
      </div>

      {returning && !paid && <PaymentRefresh />}
      {((returning && !paid) || !access.available) && (
        <div
          className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line bg-surface-2 p-4 text-sm"
          role="status"
        >
          <p className="text-muted">
            {access.available
              ? "Your access updates when payment is confirmed. If it hasn’t changed yet, refresh in a moment."
              : "Your application balance is temporarily unavailable. Please try again shortly."}
          </p>
          <form action="/dashboard" method="get">
            <button type="submit" className="font-medium underline underline-offset-4">
              Refresh dashboard
            </button>
          </form>
        </div>
      )}
      <div className="mt-8 grid grid-cols-2 overflow-hidden rounded-xl border border-line bg-surface sm:grid-cols-3">
        <div className="col-span-2 flex flex-wrap items-center justify-between gap-2 border-b border-line p-5 sm:col-span-1 sm:block sm:border-r sm:border-b-0">
          <div>
            <p className="text-xs text-subtle">Plan</p>
            <p className="mt-1 font-display text-xl font-medium">
              {plan ?? (access.available ? "Free" : "—")}
            </p>
          </div>
          {access.pro || access.monthly ? (
            <form action="/api/billing/checkout" method="post" className="sm:mt-2">
              <input type="hidden" name="portal" value="1" />
              <button className="text-sm text-muted underline underline-offset-4 hover:text-fg">Manage billing</button>
            </form>
          ) : !access.lifetime && access.freeSlug ? (
            <Link
              href={`/auto-apply?p=${encodeURIComponent(access.freeSlug)}`}
              className="inline-block text-sm text-muted underline underline-offset-4 hover:text-fg sm:mt-2"
            >
              Latest free draft
            </Link>
          ) : null}
        </div>
        <div className="border-r border-line p-5">
          <p className="text-xs text-subtle">{plan ? "Used in the last 30 days" : "Free applications left"}</p>
          <p className="mt-1 font-mono text-xl">
            {!access.available ? "—" : plan ? `${Math.min(access.used, access.limit)} of ${access.limit}` : `${access.freeRemaining} of ${FREE_MONTHLY}`}
          </p>
          {plan || access.credits ? (
            <p className="mt-2 text-sm text-muted">{access.credits ? `${access.credits} extra saved` : "New programs only"}</p>
          ) : <Link
            href="/pricing"
            className="mt-2 inline-block text-sm text-muted underline underline-offset-4 hover:text-fg"
          >
            View plans
          </Link>}
        </div>
        <div className="p-5">
          <p className="text-xs text-subtle">Saved applications</p>
          <p className="mt-1 font-mono text-xl">{rawRows ? rows.length : "—"}</p>
          <p className="mt-2 text-sm text-muted">Free revisions</p>
        </div>
      </div>

      <PlaybookCard />
      <div className="mt-5">
        <CompanyProfile key={email + String(paid)} account={{ email, name: session.user.name }}
          initial={company} openInitially={paid && !company} />
      </div>
      <AlertSettings key={email + String(twiceWeekly)} enabled={alertsOn} hasProfile={!!company}
        twiceWeekly={twiceWeekly} lifetime={access.lifetime} />
      <section className="mt-10">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-xl font-medium tracking-tight">Your applications</h2>
          {access.available && (
            <Link
              href={needsPlan ? "/pricing" : "/auto-apply"}
              className="rounded-lg bg-fg px-4 py-2.5 text-sm font-medium text-bg hover:opacity-85"
            >
              {needsPlan ? "View plans" : !plan && access.freeRemaining > 0 ? "Start free application" : "New application"}
            </Link>
          )}
        </div>
        <p className="mt-3 text-sm leading-relaxed text-muted">
          {plan ? `Your plan includes ${access.limit} new programs in any 30 days. `
            : `You can apply to ${FREE_MONTHLY} new programs for free in any 30 days. `}
          {needsPlan && "Each free application becomes available again 30 days after you use it. "}
          Revisions are free.{" "}
          Review your draft, then submit it yourself on the official site or by email.
        </p>
        {!rawRows ? (
          <p role="alert" className="mt-6 text-sm text-muted">
            We couldn’t load your saved applications. Refresh to try again.
          </p>
        ) : rows.length === 0 ? (
          <div className="mt-6 rounded-2xl border border-dashed border-line-strong p-10 text-center text-sm text-muted">
            No applications yet.{" "}
            <Link href="/" className="text-fg underline underline-offset-4">
              Find programs you qualify for
            </Link>
            .
          </div>
        ) : (
          <ul className="mt-6 divide-y divide-line overflow-hidden rounded-2xl border border-line">
            {rows.map((r) => {
              const p = bySlug.get(programId(r.program_slug));
              const label = statusLabel(r.status);
              const color = ["sent", "submitted", "accepted"].includes(r.status) ? "text-grant" : "text-muted";
              return (
                <li key={r.program_slug}>
                  <Link
                    href={`/auto-apply?p=${encodeURIComponent(r.program_slug)}`}
                    className="flex items-center gap-3 px-4 py-4 hover:bg-surface-2 focus-visible:-outline-offset-2 sm:gap-4 sm:px-5"
                  >
                    {p && <Logo url={p.website} slug={p.slug} name={p.name} size={36} />}
                    <div className="min-w-0 flex-1">
                      <p className="font-medium wrap-anywhere">{p?.name ?? r.program_slug}</p>
                      <p className="mt-0.5 text-xs text-subtle">
                        Updated {new Date(r.updated_at).toISOString().slice(0, 10)}
                        <span className={`ml-2 ${color}`}>{label}</span>
                      </p>
                    </div>
                    <span className="shrink-0 text-sm font-medium">
                      <span className="max-sm:sr-only">Open draft </span>
                      <span aria-hidden>→</span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>
      {keys && <PasskeySettings enabled={keys.length > 0} />}
      <div className="mt-8 flex flex-wrap gap-5 text-sm text-muted underline underline-offset-4">
        <Link href="/contact?topic=billing">Get billing support</Link>
        <Link href="/contact?topic=delete">Request account deletion</Link>
      </div>
    </div>
  );
}
