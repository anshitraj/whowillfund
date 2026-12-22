"use client";

import { useId, useState } from "react";
import type { Company } from "@/lib/auto-apply";
import { readJson } from "@/lib/read-json";
import { track } from "@/lib/analytics";
import { Water } from "@/components/water";

export function DeckImport({ onImport, busy, setBusy }: {
  onImport: (patch: Partial<Company>) => void;
  busy: boolean;
  setBusy: (value: boolean) => void;
}) {
  const id = useId();
  const [error, setError] = useState("");
  async function read(file: File) {
    setError("");
    if (!file.size || !/\.pdf$/i.test(file.name) || file.size > 4 * 1024 * 1024) {
      setError("Choose a PDF up to 4 MB.");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/auto-apply/deck", {
        method: "POST", body: file, headers: { "Content-Type": "application/pdf" },
      });
      const data = await readJson(res);
      if (!res.ok || !data.patch) throw new Error(data.error || "Couldn’t read this deck.");
      onImport(data.patch);
      track("deck_imported", {});
    } catch (e) {
      setError(e instanceof Error && !(e instanceof SyntaxError) ? e.message : "Try uploading again or continue manually.");
    } finally { setBusy(false); }
  }
  return (
    <div>
      <label aria-busy={busy} className="relative isolate flex cursor-pointer aria-busy:cursor-progress items-center gap-4 rounded-lg border border-dashed border-line-strong bg-white/60 px-4 py-4 hover:border-fg focus-within:outline-2 focus-within:outline-accent-dark">
        {busy && <Water seconds={5} className="text-[#cfddfa]" />}
        <svg className="size-6 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
          <path d="M12 16V3m-5 5 5-5 5 5M4 15v5h16v-5"/>
        </svg>
        <span className="text-sm font-medium" role="status">
          {busy ? "Reading your deck…" : "Add pitch deck"}
          <span className="mt-0.5 block text-xs font-normal text-muted">{busy ? "Finding your team, progress and funding details" : "Optional PDF · Up to 4 MB"}</span>
        </span>
        <input type="file" className="sr-only" aria-describedby={id} accept="application/pdf,.pdf" disabled={busy}
          onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ""; if (file) void read(file); }} />
      </label>
      <p id={id} className="mt-2 text-xs leading-relaxed text-muted">
        Choosing a PDF sends it to our AI provider to read your team, traction and funding details. We don’t store the PDF.
      </p>
      {error && <p role="alert" className="mt-2 text-sm text-danger">{error}</p>}
    </div>
  );
}
