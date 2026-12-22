import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { auth } from "@/auth";
import { getApplicationAccess, getSavedApplication } from "@/lib/application-access";
import { contactTier, programForViewer } from "@/lib/program-contacts";
import { getProgram, getProgramCards } from "@/lib/programs";
import { getCompanyProfile } from "@/lib/company-profile";
import { Workspace } from "./workspace";
import { programId } from "@/lib/program-identity";
import { programPhase } from "@/lib/deadline";
import { PACKS } from "@/lib/credit-packs";
import { checkoutReady } from "@/lib/billing";

export const metadata: Metadata = { title: "Auto-apply", robots: { index: false } };

export default function AutoApplyPage({ searchParams }: PageProps<"/auto-apply">) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-6xl px-5 pt-10">
          <div className="skeleton h-10 w-64 rounded" />
          <div className="skeleton mt-8 h-96 rounded-2xl" />
        </div>
      }
    >
      <Gate searchParams={searchParams} />
    </Suspense>
  );
}

async function Gate({ searchParams }: { searchParams: PageProps<"/auto-apply">["searchParams"] }) {
  await connection();
  const sp = await searchParams;
  const slug = typeof sp.p === "string" ? programId(sp.p) : "";
  const session = await auth().catch(() => null);
  const email = session?.user?.email;
  if (!email) {
    redirect(`/login?next=${encodeURIComponent(`/auto-apply${slug ? `?p=${slug}` : ""}`)}`);
  }

  const [access, program, cards, saved, company] = await Promise.all([
    getApplicationAccess(email, slug),
    slug ? getProgram(slug) : undefined,
    getProgramCards(),
    getSavedApplication(email, slug),
    getCompanyProfile(email).catch(() => null),
  ]);

  const tier = contactTier(access);
  // Keep a founder’s saved text when their subscription ends, without sending the directory address.
  const edits = saved?.draft.edits;
  const visibleSaved = saved && edits?.partner && tier === "free"
    ? { ...saved, draft: { ...saved.draft, edits: { ...edits, partner: undefined } } }
    : saved;
  const now = new Date();
  const ended = !!program && programPhase(program, now).phase === "ended";
  return (
    <Workspace
      ended={ended}
      availablePacks={PACKS.filter(checkoutReady).map((pack) => pack.id)}
      email={email}
      userName={session.user.name}
      initialCompany={company}
      key={email + ":" + slug}
      access={access}
      saved={visibleSaved}
      program={program ? programForViewer(program, tier) : null}
      options={cards.filter((c) => c.slug === slug || programPhase(c, now).phase !== "ended")
        .map((c) => ({ slug: c.slug, name: c.name, type: c.type }))}
    />
  );
}
