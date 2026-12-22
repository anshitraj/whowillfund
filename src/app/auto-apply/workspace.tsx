"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Logo, TypeBadge } from "@/components/program-card";
import { CompanyProfile } from "@/components/company-profile";
import { ContactUnlock } from "@/components/contact-unlock";
import type { Company, Draft } from "@/lib/auto-apply";
import { readJson } from "@/lib/read-json";
import { Water } from "@/components/water";
import { LIFETIME, MONTHLY, PACKS } from "@/lib/credit-packs";
import type { ApplicationAccess } from "@/lib/application-access";
import { DraftView } from "./draft-view";
import { CheckoutForm } from "@/components/checkout-form";
import { track } from "@/lib/analytics";
import type { Program, ProgramType } from "@/lib/types";

export function Workspace({
  email,
  userName,
  initialCompany,
  access,
  saved,
  program,
  options,
  ended,
  availablePacks,
}: {
  ended: boolean;
  availablePacks: string[];
  email: string;
  userName: string | null;
  initialCompany: Company | null;
  access: ApplicationAccess;
  saved: { draft: Draft; profile: Company; status: string } | null;
  program: Program | null;
  options: { slug: string; name: string; type: ProgramType }[];
}) {
  const router = useRouter();
  const [company, setCompany] = useState(initialCompany);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState(saved);
  const [credits, setCredits] = useState(access.credits);
  const [revision, setRevision] = useState(0);
  const revise = !!result || access.existing;
  const spendCredit = !revise && access.requiresCredit;

  async function draft() {
    if (!program) return;
    if (revise && result && !window.confirm("Generate a new draft? This replaces the current draft and its edits.")) return;
    if (!company) return setError("Save your pitch profile first.");
    setBusy(true);
    setError(null);
    const event = { program_type: program.type, revision: revise };
    track("draft_requested", event);
    try {
      const res = await fetch("/api/auto-apply", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ slug: program.slug, company, spendCredit }),
      });
      const data = await readJson(res);
      if (!res.ok) throw new Error(data.error ?? "Something went wrong.");
      track("draft_saved", event);
      setResult({ draft: data.draft, status: data.status, profile: company });
      setCredits(data.credits);
      setRevision((v) => v + 1);
      requestAnimationFrame(() => document.getElementById("draft-preview")?.scrollIntoView({ block: "start" }));
    } catch (e) {
      track("draft_failed", event);
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-6xl px-5 pt-10 pb-24">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono text-xs tracking-wider text-subtle uppercase">Auto-apply</p>
          <h1 className="mt-2 font-display text-[32px] font-medium tracking-tight">
            {program
              ? program.type === "venture"
                ? `Pitch ${program.name}`
                : `Apply to ${program.name}`
              : "Pick a program to apply to"}
          </h1>
        </div>
        <Link href="/dashboard" className="text-sm text-muted hover:underline">
          {access.limit ? `${Math.max(0, access.limit - access.used)} of ${access.limit} applications left · Dashboard ↗` : access.available
            ? `${credits ? `${credits} paid applications · ` : ""}${access.free && !revise ? `${access.freeRemaining} free remaining · ` : ""}Dashboard ↗`
            : "Dashboard ↗"}
        </Link>
      </div>

      {/* Program picker */}
      <div className="mt-6">
        <select
          aria-label="Program"
          value={program?.slug ?? ""}
          onChange={(e) => router.push(`/auto-apply?p=${e.target.value}`)}
          className="w-full max-w-md rounded-lg border border-line-strong bg-surface px-3 py-2.5 text-sm outline-none focus:border-[#555]"
        >
          <option value="">Choose a program…</option>
          {options.map((o) => (
            <option key={o.slug} value={o.slug}>
              {o.name}
            </option>
          ))}
        </select>
      </div>

      <div className="mt-8 grid items-start gap-6 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
        <section className={result ? "min-w-0 space-y-4" : "contents"}>
          <CompanyProfile account={{ email, name: userName }} initial={initialCompany}
            openInitially={!initialCompany && !saved && access.allowed}
            fallback={saved?.profile} onSaved={(value) => { setCompany(value); setError(null); }} />
          {program ? (
            <div className="min-w-0 rounded-xl border border-line bg-surface p-5 sm:p-6">
              <div className="flex flex-wrap items-start gap-3">
                <Logo slug={program.slug} url={program.website} size={44} />
                <div className="min-w-0 flex-1">
                  <h2 className="font-display text-lg font-medium tracking-tight">{program.name}</h2>
                  <p className="font-mono text-sm text-muted">{program.amount}</p>
                </div>
                <TypeBadge type={program.type} />
              </div>
              <ContactUnlock program={program} />
              <h3 className="mt-6 text-xs font-medium text-fg">What to prepare</h3>
              <p className="mt-1 text-xs text-muted">Check the official application for current questions and eligibility.</p>
              <ul className="mt-3 space-y-2">
                {program.requirements.map((r) => (
                  <li key={r} className="flex gap-2.5 text-sm text-muted">
                    <span className="mt-1.5 size-1.5 shrink-0 rounded-lg bg-line-strong" />
                    {r}
                  </li>
                ))}
              </ul>

              {ended && !revise ? (
                <p className="mt-5 text-sm text-muted">This application round has ended. Choose another program. This didn’t use an application.</p>
              ) : !access.available ? (
                <p className="mt-5 text-sm text-danger">Couldn’t verify your balance. Refresh the page to retry.</p>
              ) : access.allowed ? (
                <>
                  <button
                    type="button"
                    onClick={draft}
                    disabled={!company || busy}
                    aria-busy={busy}
                    className="action action-dark relative isolate mt-6 w-full disabled:opacity-55 aria-busy:cursor-progress aria-busy:opacity-100"
                  >
                    {busy && <Water seconds={18} />}
                    {busy
                      ? revise ? "Rewriting your draft…" : "Writing your draft…"
                      : revise
                        ? "Revise draft for free"
                        : `Prepare ${program.type === "venture" ? "pitch email" : "application"}${spendCredit ? " · uses 1 of " + credits : access.free ? " for free" : ""}`}
                  </button>
                  <p className="mt-3 text-center text-sm text-muted">
                    {busy ? "Writing it, then checking every claim against your profile. Usually about 20 seconds." : company ? "You’ll get an editable email and application prompt. Nothing is sent automatically." : "Save your pitch profile first. Setting it up is free."}
                  </p>
                </>
              ) : (
                <div className="mt-6 border-t border-line pt-5">
                  <h3 className="font-medium">{access.limit ? "You’ve reached your limit" : "You’ve used your free applications"}</h3>
                  <p className="mt-2 text-sm text-muted">
                    {access.limit
                      ? `You’ve prepared ${access.limit} new programs in the last 30 days. More open up as those pass 30 days. You can still revise saved drafts.`
                      : `Each free application becomes available again after 30 days. You can still revise saved drafts or upgrade for ${MONTHLY.monthly} or ${LIFETIME.monthly} applications a month.`}
                  </p>
                  <div className="mt-4 grid gap-2 sm:grid-cols-2">
                    {PACKS.filter((pack) => !access.lifetime && !(pack.recurring && access.limit)).map((pack) => (
                      <CheckoutForm key={pack.id} pack={pack} ready={availablePacks.includes(pack.id)} compact />
                    ))}
                  </div>
                  <a
                    className="mt-4 block text-center text-sm underline"
                    href={program.applyUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Apply on the official site ↗
                  </a>
                </div>
              )}
              {error && <p className="mt-3 text-sm text-danger">{error}</p>}
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-line-strong p-8 text-center text-sm text-muted">
              Choose a program above, or{" "}
              <Link href="/" className="text-fg underline underline-offset-4">
                match your startup
              </Link>{" "}
              first.
            </div>
          )}

        </section>
        {result && program && (
          <div id="draft-preview" className="min-w-0 scroll-mt-20">
            <DraftView key={revision} result={result} program={program} />
          </div>
        )}
      </div>
    </div>
  );
}
