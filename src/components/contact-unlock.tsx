"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import type { ProgramCard } from "@/lib/types";
import type { ProgramContacts } from "@/lib/program-contacts";
import { MailIcon, PhoneIcon, XIcon } from "./channel-icons";
import { PitchContact } from "./pitch-contact";

type Listing = Pick<ProgramCard, "slug" | "type" | "name" | "contactOptions" | "applyUrl">;

function Lock() {
  return <svg viewBox="0 0 20 20" className="size-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
    <path d="M6 8V6a4 4 0 0 1 8 0v2" />
    <rect x="3.5" y="8" width="13" height="10" rx="2" />
    <path d="M10 12v2" strokeLinecap="round" />
  </svg>;
}

export function ContactUnlock({ program, compact = false }: { program: Listing; compact?: boolean }) {
  const [open, setOpen] = useState(false);
  const options = program.contactOptions;
  const available = options?.email || options?.x || options?.call;
  const label = options?.email ? "Unlock email" : available ? "Unlock contacts" : "Contact options";
  if (compact && !available && program.type !== "venture" && program.type !== "grant") return null;
  return (
    <>
      <button type="button" aria-haspopup="dialog" onClick={() => setOpen(true)}
        aria-label={label + " for " + program.name}
        className={compact
          ? "absolute top-0 right-1 z-10 inline-flex min-h-11 items-center justify-center px-1.5 text-xs text-fg"
          : "my-4 inline-flex min-h-11 items-center rounded-lg border border-line-strong bg-bg px-4 text-sm font-medium hover:border-fg"}>
        <span className={`inline-flex items-center gap-1.5 ${compact ? "rounded-md bg-white px-2.5 py-1.5 font-medium shadow-sm" : ""}`}>
          {available ? <Lock /> : <MailIcon className="size-4" />}{label}
        </span>
      </button>
      {open && <ContactDialog program={program} onClose={() => setOpen(false)} />}
    </>
  );
}

function ContactDialog({ program, onClose }: { program: Listing; onClose: () => void }) {
  const title = useId();
  const ref = useRef<HTMLDialogElement>(null);
  const [result, setResult] = useState<ProgramContacts | "signin" | "error">();
  const [attempt, setAttempt] = useState(0);
  const { name, slug, contactOptions: options } = program;
  const email = options?.email;
  const direct = options?.call || options?.x;
  const available = !!(email || direct);

  useEffect(() => {
    const modal = ref.current!;
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    modal.showModal();
    return () => {
      modal.close();
      document.body.style.overflow = before;
    };
  }, []);

  useEffect(() => {
    if (!available) return;
    const controller = new AbortController();
    async function load() {
      const res = await fetch("/api/programs/" + encodeURIComponent(slug) + "/contacts", {
        cache: "no-store", signal: controller.signal,
      });
      if (res.status === 401) return setResult("signin");
      if (res.status === 403) return setResult({ tier: "free" });
      if (!res.ok) throw new Error();
      setResult(await res.json());
    }
    load().catch(() => { if (!controller.signal.aborted) setResult("error"); });
    return () => controller.abort();
  }, [slug, available, attempt]);

  const data = typeof result === "object" ? result : undefined;
  const locked = !data || data.tier === "free";
  const showPlans = available && (result === "signin" || data?.tier === "free" || (data?.tier === "monthly" && direct));
  return (
    <dialog ref={ref} aria-labelledby={title} onCancel={onClose} onClick={(e) => { if (e.target === ref.current) onClose(); }}
      className="m-auto max-h-[85dvh] w-[min(27rem,calc(100%-2rem))] rounded-xl border border-line bg-bg p-0 text-sm leading-relaxed text-fg shadow-xl backdrop:bg-black/30 backdrop:backdrop-blur-sm">
      <div className="p-5 sm:p-6">
        <div className="flex items-start justify-between gap-2 border-b border-line pb-4">
          <div>
            <p className="mb-1 text-xs text-subtle">Program contacts</p>
            <h2 id={title} className="font-display text-xl leading-tight font-semibold tracking-tight">{name}</h2>
          </div>
          <button type="button" aria-label="Close contacts" onClick={onClose} className="-mt-2 -mr-2 size-11 shrink-0 rounded-lg text-2xl hover:bg-surface-2">×</button>
        </div>
        {email && locked && <p className="mt-4 text-muted">{options?.purpose ?? "Pitch enquiries"} · Check the program’s instructions before sending a deck.</p>}
        {!email && <p className="mt-4 text-muted">No confirmed {program.type === "venture" ? "pitch " : ""}email. Check the official application instructions before reaching out.</p>}
        {available && !result && <p className="my-4 text-muted" role="status">Checking your access…</p>}
        {result === "error" && <p className="my-4" role="alert">Couldn’t load contacts. <button className="underline" onClick={() => { setResult(undefined); setAttempt(attempt + 1); }}>Try again</button></p>}
        {data?.inbox && <div className="my-4 space-y-1">
          <p className="font-medium">{data.inbox.purpose}</p>
          <a className="block wrap-anywhere underline" href={"mailto:" + data.inbox.email}>{data.inbox.email}</a>
          <Evidence href={data.inbox.source} />
        </div>}
        {data && !locked && email && <PitchContact program={{ type: program.type, pitch: data.pitch, pitchPartners: data.partners }} />}
        {data?.direct?.map((channel) => (
          <div key={channel.url} className="my-4">
            <a className="inline-flex items-center gap-2 font-medium underline" href={channel.url} target="_blank" rel="noreferrer">
              {channel.label.startsWith("X ") ? <XIcon className="size-4" /> : <PhoneIcon className="size-4" />}
              {channel.label}
            </a>
            <div><Evidence href={channel.source} /></div>
          </div>
        ))}
        {showPlans && (
          <div className="mt-4 space-y-3">
            {email && locked && <p className="flex items-center gap-2"><MailIcon className="size-4 shrink-0" />Email · Monthly or Lifetime</p>}
            {options?.call && <p className="flex items-center gap-2"><PhoneIcon className="size-4 shrink-0" />Office phone or call booking · Lifetime</p>}
            {options?.x && <p className="flex items-center gap-2"><XIcon className="size-4 shrink-0" />Official X profile · Lifetime</p>}
            {result === "signin" && <Link className="action action-dark w-full" href={"/login?next=" + encodeURIComponent("/p/" + slug + "#contact")}>Sign in to unlock</Link>}
            <Link href="/pricing" className="action w-full">{data?.tier === "monthly" || !email ? "View Lifetime" : "View plans"}</Link>
          </div>
        )}
        <a className="mt-5 inline-block text-muted underline underline-offset-4" target="_blank" rel="noreferrer" href={program.applyUrl}>Official application page ↗</a>
      </div>
    </dialog>
  );
}

function Evidence({ href }: { href: string }) {
  return <a className="text-xs text-muted underline" href={href} rel="noreferrer" target="_blank">View source ↗</a>;
}
