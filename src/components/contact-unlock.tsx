"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { PACKS } from "@/lib/credit-packs";
import { PlanLink } from "./plan-link";
import { Logo } from "./program-logo";
import type { ProgramCard } from "@/lib/types";
import type { ProgramContacts } from "@/lib/program-contacts";
import { MailIcon, PhoneIcon, XIcon } from "./channel-icons";
import { LinkedInIcon, PeopleContacts } from "./people-contacts";
import { PitchContact } from "./pitch-contact";

type Listing = Pick<ProgramCard, "slug" | "type" | "name" | "contactOptions" | "applyUrl" | "website">;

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
  const available = options?.email || options?.x || options?.call || options?.linkedin || options?.people;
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
      {open && createPortal(<ContactDialog program={program} onClose={() => setOpen(false)} />, document.body)}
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
  const basics = !!(email || options?.linkedin || options?.people);
  const available = !!(basics || direct);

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
      const contacts = await res.json();
      if (!controller.signal.aborted) setResult(contacts);
    }
    load().catch(() => { if (!controller.signal.aborted) setResult("error"); });
    return () => controller.abort();
  }, [slug, available, attempt]);

  const data = typeof result === "object" ? result : undefined;
  const loaded = data || result === "signin";
  const locked = !data || data.tier === "free";
  const showPlans = available && (locked || (data.tier === "monthly" && direct));
  const showPro = locked && basics;
  const offers = PACKS.filter((pack) => !pack.recurring || showPro);
  return (
    <dialog ref={ref} aria-labelledby={title} onCancel={onClose} onClick={(e) => { if (e.target === ref.current) onClose(); }}
      className="m-auto max-h-[calc(100dvh-2rem)] w-[min(29rem,calc(100%-2rem))] overscroll-contain rounded-2xl border border-line bg-bg p-0 text-sm leading-relaxed text-fg shadow-xl backdrop:bg-black/30 backdrop:backdrop-blur-sm">
      <div className="p-4 sm:p-6">
        <div className="flex items-center gap-3 border-b border-line pb-5">
          <Logo slug={slug} name={name} url={program.website} size={48} />
          <div className="min-w-0 flex-1">
            <p className="mb-0.5 text-xs text-subtle">Program contacts</p>
            <h2 id={title} className="font-display text-xl leading-tight font-semibold tracking-tight sm:text-[22px]">{name}</h2>
          </div>
          <button type="button" aria-label="Close contacts" onClick={onClose} className="-mr-2 grid size-11 shrink-0 place-items-center rounded-xl text-muted hover:bg-surface-2 hover:text-fg">
            <svg viewBox="0 0 24 24" aria-hidden className="size-5" fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="1.8">
              <path d="m6 6 12 12M18 6 6 18" />
            </svg>
          </button>
        </div>
        {!email && !options?.people && <p className="mt-4 text-muted">No confirmed {program.type === "venture" ? "pitch " : ""}email. Use the official application page to apply.</p>}
        {available && !result && <p className="my-4 text-muted" role="status">Checking your access…</p>}
        {result === "error" && <p className="my-4" role="alert">Couldn’t load contacts. <button className="underline" onClick={() => { setResult(undefined); setAttempt(attempt + 1); }}>Try again</button></p>}
        {data?.inbox && <div className="my-4 space-y-1">
          <p className="font-medium">{data.inbox.purpose}</p>
          <a className="block wrap-anywhere underline" href={"mailto:" + data.inbox.email}>{data.inbox.email}</a>
          <Evidence href={data.inbox.source} />
        </div>}
        {data && !locked && (data.pitch || data.partners?.length) && <PitchContact program={{ type: program.type, pitch: data.pitch, pitchPartners: data.partners }} />}
        {!!data?.people?.length && <PeopleContacts people={data.people} heading={program.type === "venture" ? "People who invest here" : "Program team"} />}
        {data?.linkedin && <div className="my-4">
          <a className="inline-flex items-center gap-2 font-medium underline" href={data.linkedin.url} target="_blank" rel="noreferrer">
            <LinkedInIcon className="size-4" />LinkedIn page
          </a>
          <div><Evidence href={data.linkedin.source} /></div>
        </div>}
        {data?.direct?.map((channel) => (
          <div key={channel.url} className="my-4">
            <a className="inline-flex items-center gap-2 font-medium underline" href={channel.url} target="_blank" rel="noreferrer">
              {channel.label.startsWith("X ") ? <XIcon className="size-4" /> : <PhoneIcon className="size-4" />}
              {channel.label}
            </a>
            <div><Evidence href={channel.source} /></div>
          </div>
        ))}
        {loaded && showPlans && (
          <div>
            <ul className="space-y-4 border-b border-line py-5">
              {showPro && !!options?.people && (
                <li className="flex items-start gap-2.5">
                  <LinkedInIcon className="mt-0.5 size-[18px] shrink-0" />
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">{options.people} {program.type === "venture" ? (options.people === 1 ? "investor" : "investors") : (options.people === 1 ? "team contact" : "team contacts")}</p>
                    <p className="text-[13px] leading-snug text-muted">{options.peopleEmails ? `Names and profiles, ${options.peopleEmails} with a work email` : "Names, roles and profiles"}</p>
                  </div>
                  <span className="mt-0.5 text-xs text-muted">Pro or Lifetime</span>
                </li>
              )}
              {showPro && options?.linkedin && (
                <li className="flex items-center gap-2.5">
                  <LinkedInIcon className="size-[18px] shrink-0" />
                  <span className="flex-1 font-medium">LinkedIn page</span>
                  <span className="text-xs text-muted">Pro or Lifetime</span>
                </li>
              )}
              {showPro && (options?.pitch || options?.purpose) && (
                <li className="flex items-start gap-2.5">
                  <MailIcon className="mt-0.5 size-[18px] shrink-0" />
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">{options.pitch ? "Pitch email" : "Email"}</p>
                    {options?.purpose && <p className="text-[13px] leading-snug text-muted">{options.purpose}</p>}
                  </div>
                  <span className="mt-0.5 text-xs text-muted">Pro or Lifetime</span>
                </li>
              )}
              {options?.call && (
                <li className="flex items-center gap-2.5">
                  <PhoneIcon className="size-[18px] shrink-0" />
                  <span className="flex-1 font-medium">Office phone or call booking</span>
                  <span className="text-xs text-muted">Lifetime</span>
                </li>
              )}
              {options?.x && (
                <li className="flex items-center gap-2.5">
                  <XIcon className="size-[18px] shrink-0" />
                  <span className="flex-1 font-medium">Official X profile</span>
                  <span className="text-xs text-muted">Lifetime</span>
                </li>
              )}
            </ul>
            <div className={showPro ? "grid grid-cols-2 gap-2 pt-5 sm:gap-3" : "pt-5"}>
              {offers.map((pack) => (
                <div key={pack.id} className="min-w-0">
                  <p className="mb-2 flex flex-wrap items-baseline justify-center gap-x-1 text-xs text-muted sm:text-sm">
                    <span className="font-display text-xl leading-tight font-semibold tracking-tight text-fg sm:text-2xl">{pack.price}</span>
                    {pack.recurring ? "a month" : "once"}
                  </p>
                  <PlanLink pack={pack} />
                </div>
              ))}
            </div>
          </div>
        )}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-x-3 text-[13px] text-muted">
          <a className="py-1 hover:text-fg hover:underline" target="_blank" rel="noreferrer" href={program.applyUrl}>Official application page ↗</a>
          {result === "signin" && <Link className="py-1 font-medium text-fg hover:underline" href={"/login?next=" + encodeURIComponent("/p/" + slug + "#contact")}>Sign in to unlock</Link>}
        </div>
      </div>
    </dialog>
  );
}

function Evidence({ href }: { href: string }) {
  return <a className="text-xs text-muted underline" href={href} rel="noreferrer" target="_blank">View source ↗</a>;
}
