import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { auth } from "@/auth";
import { PLAYBOOK, playbookPages } from "@/lib/playbook";
import { Reader } from "./reader";

export const metadata: Metadata = {
  title: `${PLAYBOOK.title}: free ebook`,
  description: PLAYBOOK.subtitle,
  robots: { index: false },
};

export default function PlaybookPage() {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-surface-2 px-5 pt-20"><div className="skeleton mx-auto aspect-[1/1.414] max-w-xl rounded" /></div>}>
      <Playbook />
    </Suspense>
  );
}

async function Playbook() {
  await connection();
  const session = await auth().catch(() => null);
  if (!session?.user?.email) redirect("/login?next=/playbook");
  const pages = await playbookPages().catch(() => []);
  if (!pages.length) {
    return (
      <div className="mx-auto max-w-xl px-5 py-24 text-center">
        <h1 className="font-display text-2xl font-medium tracking-tight">{PLAYBOOK.title}</h1>
        <p role="alert" className="mt-3 text-muted">The book didn’t load. Refresh to try again.</p>
      </div>
    );
  }
  return <Reader title={PLAYBOOK.title} chapters={PLAYBOOK.chapters} pages={pages} />;
}
