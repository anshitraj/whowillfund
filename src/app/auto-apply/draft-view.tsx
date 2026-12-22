"use client";
import { APPLICATION_STATUS } from "@/lib/application-status";
import { useState, useSyncExternalStore } from "react";
import type { Company, Draft } from "@/lib/auto-apply";
import { applicationFormat, defaultFormat, outreachFormats, renderPitch, type OutreachExtras } from "@/lib/pitch-formats";
import { applicationPrompt } from "@/lib/application-prompt";
import type { Program } from "@/lib/types";
import { track } from "@/lib/analytics";
import { readConsent, subscribeConsent } from "@/lib/consent";
import { Water } from "@/components/water";
import Link from "next/link";

const agents = [
  ["Grok", "grok.png", "https://grok.com/"],
  ["Muse", "muse.svg", "https://muse.ai/"],
  ["Hermes", "hermes.png", "https://hermesagent.com/"],
  ["Instinct", "instinct.png", "https://instinct.com/"],
  ["Hark", "hark.png", "https://hark.com/"],
];

function Copy({ text, label, secondary, icon }: { text: string; label: string; secondary?: boolean; icon?: string }) {
  const [state, setState] = useState<"idle" | "copied" | "manual">("idle");
  return (
    <>
      <button
        type="button"
        disabled={!text.trim()}
        className={secondary ? "action w-full gap-2" : "action action-dark w-full"}
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(text);
            setState("copied");
            setTimeout(() => setState("idle"), 2400);
          } catch {
            setState("manual");
          }
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {icon && <img src={`/marks/${icon}`} alt="" width={20} height={20} className="size-5 rounded-sm object-contain" />}
        <span aria-live="polite">{state === "copied" ? "Copied" : label}</span>
      </button>
      {state === "manual" && (
        <textarea
          aria-label="Select and copy manually"
          className="mt-2 w-full rounded-lg border border-line p-2 text-sm"
          onFocus={(e) => e.target.select()}
          readOnly
          value={text}
        />
      )}
    </>
  );
}

export function DraftView({
  result,
  program,
}: {
  result: { profile: Company; draft: Draft; status: string };
  program: Program;
}) {
  const { draft, profile } = result;
  const [status, setStatus] = useState(result.status);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  async function updateStatus(value: string) {
    setSaving(true);
    setNotice("");
    try {
      const response = await fetch("/api/auto-apply", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ slug: program.slug, status: value }),
      });
      if (!response.ok) throw new Error();
      setStatus(value);
      setNotice("Status saved");
    } catch {
      setNotice("Couldn’t save status. Try again.");
    } finally {
      setSaving(false);
    }
  }
  const people = program.pitchPartners ?? [];
  const route = program.pitch;
  const findPerson = (email?: string) => people.find((person) => person.email === email);
  const [lastSaved, setLastSaved] = useState(() => {
    const format = draft.edits?.format ?? draft.format ?? defaultFormat(profile, draft.pitch);
    const partner = findPerson(draft.edits?.partner)?.email ?? "";
    const extra: OutreachExtras = draft.edits?.extra ?? {};
    const content = draft.edits ?? renderPitch(program, profile, format, draft.fit, findPerson(partner), extra, draft.pitch);
    return {
      format, partner, extra,
      prompt: draft.edits?.prompt ?? applicationPrompt(program, profile, draft),
      subject: content.subject, body: content.body,
    };
  });
  const [edits, setEdits] = useState(lastSaved);
  const { format, partner, extra, prompt, subject, body } = edits;
  const [rated, setRated] = useState(false);
  const consent = useSyncExternalStore(subscribeConsent, readConsent, () => null);
  const dirty = JSON.stringify(edits) !== JSON.stringify(lastSaved);
  async function saveEdits() {
    setSaving(true);
    setNotice("");
    try {
      const response = await fetch("/api/auto-apply", {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug: program.slug, edits }),
      });
      if (!response.ok) throw new Error();
      setLastSaved(edits);
      setNotice("Edits saved");
    } catch {
      setNotice("Edits could not be saved. Keep a copy and try again.");
    } finally { setSaving(false); }
  }

  const [confirmed, setConfirmed] = useState(false);
  const selected = findPerson(partner);
  const recipient = selected?.email || route?.email || "";
  const source = selected?.source || route?.source;
  const needsCheck = !!selected || route?.confirm;
  const viaForm = !!route && !recipient;
  const mail = `mailto:${recipient}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  const dm = format === 6;

  function reformat(next: Partial<Pick<typeof edits, "format" | "partner" | "extra">>) {
    const current = renderPitch(program, profile, format, draft.fit, selected, extra, draft.pitch);
    if ((current.subject !== subject || current.body !== body) &&
      !window.confirm("Replace the edited message with a fresh version from your profile?")) return;
    const values = { ...edits, ...next };
    setEdits({ ...values, ...renderPitch(program, profile, values.format, draft.fit, findPerson(values.partner), values.extra, draft.pitch) });
    setConfirmed(false);
    setNotice("");
  }

  const inputClass = "mt-1 w-full min-w-0 rounded-lg border border-line-strong bg-bg p-3 text-sm";
  const fields: [keyof OutreachExtras, string][] = format === 4 ? [["sender", "Introducer’s name"], ["role", "Their role"]]
    : format === 5 ? [["ask", "Question for this investor"]]
    : format === 7 ? [["original", "Original subject"], ["update", "New progress since your last email"]]
    : format === 8 ? [["month", "Month"], ["update", "Last month → this month"], ["next", "Next milestone and date"], ["ask", "One small request"]] : [];
  const incomplete = fields.some(([key]) => !extra[key]?.trim()) || !body.trim() || (!dm && !subject.trim());
  const layout = applicationFormat(program.type);
  const answerText = draft.answers.filter((a) => a.answer !== "Not provided").map((a) => a.question + "\n" + a.answer).join("\n\n");
  const emailPanel = (
    <section className="min-w-0 space-y-3">
      <h3 className="font-display text-xl font-semibold">{dm ? "Direct message" : "Pitch email"}</h3>
      <label className="block text-sm font-medium">Format
        <select className={inputClass + " truncate pr-8"} value={format} onChange={(e) => {
          const n = Number(e.target.value);
          reformat({ format: n, extra: n === 7 ? { original: subject || draft.email?.subject } : {} });
        }}>
          {outreachFormats.map((label, index) => <option value={index + 1} key={label}>{index + 1} · {label}</option>)}
        </select>
      </label>
      {people.length > 0 && (
        <label className="block text-sm font-medium">Recipient
          <select className={inputClass + " pr-8"} value={partner} onChange={(e) => reformat({ partner: e.target.value })}>
            <option value="">{route?.email || (route ? "Firm’s application form" : "Choose your own recipient")}</option>
            {people.map((person) => <option key={person.email} value={person.email}>{person.name}</option>)}
          </select>
        </label>
      )}
      <div className="space-y-1 text-sm leading-relaxed wrap-anywhere text-muted">
        {selected && <p className="font-medium text-fg">{selected.name} · {selected.focus}</p>}
        {selected && <p>{selected.invitation}</p>}
        {!dm && <p>{recipient ? `To ${recipient}` : viaForm ? "Copy your pitch into the firm’s form." : "Choose a recipient yourself. We couldn’t confirm a pitch inbox."}</p>}
        {!selected && route?.note && <p>{route.note}</p>}
        {source && <a className="inline-block underline underline-offset-4" href={source} target="_blank" rel="noopener noreferrer">
          {selected ? "Read the invitation" : "View official instructions"} ↗
        </a>}
        {selected?.profile && <a className="ml-3 inline-block underline underline-offset-4" href={selected.profile} target="_blank" rel="noopener noreferrer">Investor bio ↗</a>}
        {format === 4 && <p>Give this to your introducer to review and forward.</p>}
        {format === 7 && <p>Follow up once, 4–7 days after your first email.</p>}
        {format === 8 && <p>Use only with an investor you’ve spoken to before.</p>}
      </div>
      {fields.map(([key, label]) => (
        <label key={key} className="block text-sm font-medium">{label}
          <input className={inputClass} maxLength={500} value={extra[key] ?? ""}
            onChange={(e) => reformat({ extra: { ...extra, [key]: e.target.value } })} />
        </label>
      ))}
      {!dm && <label className="block text-sm font-medium">Subject
        <textarea value={subject} maxLength={500} rows={2}
          onChange={(e) => setEdits({ ...edits, subject: e.target.value.replace(/[\r\n]+/g, " ") })}
          className={inputClass + " block field-sizing-content resize-y"} />
      </label>}
      <textarea
        aria-label={dm ? "Message draft" : "Email draft"} value={body} maxLength={20000}
        onChange={(e) => setEdits({ ...edits, body: e.target.value })}
        rows={dm ? 5 : 12} className="w-full rounded-lg border border-line-strong p-3 text-sm leading-relaxed"
      />
      {needsCheck && !dm && (
        <label className="flex items-start gap-2 text-sm">
          <input className="mt-1 size-4 shrink-0 accent-fg" type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} />
          I’ve read the invitation and my startup fits this recipient’s focus.
        </label>
      )}
      {incomplete ? <p className="text-sm text-muted">Complete the fields above to copy your message.</p> :
        dm ? <Copy text={body} label="Copy message" /> : (
          <div className="grid gap-2 sm:grid-cols-2">
            <Copy text={subject} label="Copy subject" secondary />
            <Copy text={body} label="Copy body" secondary />
            <Copy text={subject + "\n\n" + body} label="Copy email" />
            {viaForm ? (
              <a className="action" href={program.applyUrl} target="_blank" rel="noopener noreferrer">Open application ↗</a>
            ) : (
              <a className="action aria-disabled:opacity-50" href={needsCheck && !confirmed ? undefined : mail}
                aria-disabled={!!needsCheck && !confirmed}>Open in email app ↗</a>
            )}
          </div>
        )}
      <p className="text-xs text-muted">Review the message and links first. Only you can send it.</p>
    </section>
  );
  const promptPanel = (
    <section className="min-w-0 space-y-3">
      <h3 className="font-display text-xl font-semibold">Application prompt</h3>
      <p className="text-sm leading-relaxed text-muted">
        Review what you share before pasting it into a browser agent. The prompt asks it to stop before submission.
        You control what the agent can do.
      </p>
      <details className="rounded-lg border border-line px-3 py-2.5">
        <summary className="text-sm font-medium">Review and edit prompt</summary>
        <textarea
          aria-label="Application prompt"
          className="mt-2 w-full resize-y border-t border-line pt-3 text-sm leading-relaxed"
          value={prompt}
          rows={12}
          onChange={(e) => setEdits({ ...edits, prompt: e.target.value })}
        />
      </details>
      <Copy text={prompt} label="Copy application prompt" />
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {agents.map(([name, icon, url]) => (
          <div className="flex items-center gap-1" key={name}>
            <div className="min-w-0 flex-1">
              <Copy icon={icon} text={prompt.trim() ? name + ",\n\n" + prompt : ""} label={`Copy for ${name}`} secondary />
            </div>
            <a href={url} target="_blank" rel="noopener noreferrer" aria-label={`Open ${name} in a new tab`}
              title={`Open ${name}`} className="grid size-10 shrink-0 place-items-center rounded-md hover:bg-surface">↗</a>
          </div>
        ))}
      </div>
      <p className="text-xs text-muted">Copy, then paste into your chosen tool. Browser access varies by tool. Opening a link shares no application data.</p>
    </section>
  );
  return (
    <div className="min-w-0 space-y-6 rounded-xl border border-line-strong p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="eyebrow">{dirty ? "Unsaved edits" : "Draft saved"}</p>
        <label className="flex items-center gap-2 text-sm text-muted">
          Track status
          <select
            className="rounded-md border border-line-strong bg-bg px-2 py-2 text-fg"
            value={status}
            disabled={saving}
            onChange={(e) => updateStatus(e.target.value)}
          >
            {Object.entries(APPLICATION_STATUS).map(([id, label]) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>
        </label>
      </div>
      {draft.missing.length > 0 && (
        <div className="border-l-2 border-fellowship pl-3 text-sm">
          <h3 className="font-medium">What would make this stronger</h3>
          <ul className="mt-2 list-disc wrap-anywhere space-y-1 pl-4 text-muted">
            {draft.missing.map((m, i) => (
              <li key={i}>{m}</li>
            ))}
          </ul>
          <p className="mt-2 text-muted">Add what you have in Edit profile, then revise this draft for free.</p>
        </div>
      )}
      {program.type === "venture" ? emailPanel : promptPanel}
      <details className="border-y border-line py-4">
        <summary className="font-medium">{layout.title} · {draft.answers.length} answers</summary>
        <div className="mt-3"><Copy text={answerText} label="Copy completed answers" secondary /></div>
        {draft.answers.map((a, i) => (
          <div key={i} className="mt-4 text-sm leading-relaxed">
            <p className="font-medium">{a.question}</p>
            <p className="mt-1 whitespace-pre-wrap wrap-anywhere text-muted">{a.answer}</p>
          </div>
        ))}
      </details>
      {program.type === "venture" ? promptPanel : emailPanel}
      {dirty && <button className="action action-dark relative isolate w-full" aria-busy={saving} onClick={saveEdits} disabled={saving || !prompt.trim()}>
        {saving && <Water seconds={2} />}
        {saving ? "Saving…" : "Save edits for free"}
      </button>}
      {notice && <p role="status" className="text-sm text-muted">{notice}</p>}
      <p className="text-sm text-muted">Suggested questions may differ from the live form. Check every answer before sharing.</p>
      <div className="flex flex-wrap items-center gap-3 text-sm">
        {rated ? <span role="status">Thanks for your feedback.</span> : consent?.analytics && <>
          <span>Was this draft helpful?</span>
          {[true, false].map((helpful) => <button type="button" key={String(helpful)}
            className="rounded-lg border border-line-strong px-3 py-2"
            onClick={() => {
              track("draft_feedback", { helpful, program_type: program.type });
              setRated(true);
            }}>{helpful ? "Yes" : "No"}</button>)}
        </>}
        <Link href="/contact?topic=application" target="_blank" className="underline">Report an issue</Link>
      </div>
      <a className="action w-full" href={program.applyUrl} target="_blank" rel="noopener noreferrer">
        Visit official application ↗
      </a>
    </div>
  );
}
