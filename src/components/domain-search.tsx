"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { useIdea } from "./use-idea";
import { normalizeDomain } from "@/lib/analyze/domain";
import { track } from "@/lib/analytics";
import { SITE } from "@/lib/site";

const secondaryAction = "inline-flex h-13 items-center justify-center rounded-[10px] max-sm:rounded-xl border border-[#cfd6df] bg-white text-base max-sm:h-12 max-sm:text-sm font-medium text-[#0e1011] transition-colors hover:border-fg sm:h-[55px] sm:text-lg";

function agentPrompt(domain: string | null, idea: string) {
  const startup = domain ? `my startup at https://${domain}` : idea ? `this startup idea: ${idea}` : "my startup";
  return `Find funding for ${startup}. Use the public website or project README to identify the product, sector, stage and location. Ask only for missing details that affect eligibility.

Search ${SITE.name} (${window.location.origin}/programs) for grants, fellowships, accelerators and VC funds. If the directory is inaccessible, search public program sites directly. Verify each match against its official application page. Rank the five strongest open opportunities and show the amount, equity terms, deadline, eligibility, uncertainties and direct application link for each.

Draft answers for the best match using only verified information. Flag missing facts. Do not share private files, contact anyone, or send an application without my explicit approval.`;
}

export function DomainSearch({
  autoFocus = false,
  size = "lg",
  programCount,
}: {
  autoFocus?: boolean;
  size?: "lg" | "md";
  programCount?: number;
}) {
  const router = useRouter();
  const id = useId();
  const { submitIdea, busy, failure, clearFailure } = useIdea();
  const [idea, setIdea] = useState(false);
  const [domain, setDomain] = useState("");
  const [description, setDescription] = useState("");
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [manual, setManual] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const big = size === "lg";

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 3000);
    return () => clearTimeout(timer);
  }, [copied]);

  function reset() {
    clearFailure();
    setError("");
    setManual("");
    setCopied(false);
  }

  function invalid() {
    setError("Enter a domain like acme.com.");
    inputRef.current?.focus();
  }

  function go() {
    if (idea) {
      if (!description.trim()) router.push("/idea");
      else submitIdea(description);
      return;
    }
    const host = normalizeDomain(domain);
    if (!host) return invalid();
    track("search_submitted", { input_type: "domain" });
    router.push(`/results?d=${encodeURIComponent(host)}`);
  }

  async function copy() {
    const host = idea ? null : normalizeDomain(domain);
    if (!idea && domain.trim() && !host) return invalid();
    reset();
    const prompt = agentPrompt(host, idea ? description.trim() : "");
    try {
      await navigator.clipboard.writeText(prompt);
      setCopied(true);
    } catch {
      setManual(prompt);
    }
  }

  return (
    <div className="w-full">
      <div className="flex flex-col gap-3 max-sm:gap-2.5 sm:gap-[15px]">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            go();
          }}
          className={`flex min-w-0 items-center rounded-xl border border-line-strong bg-bg p-1 transition-colors focus-within:border-fg focus-within:ring-1 focus-within:ring-fg ${big ? "h-14 pl-4 max-sm:h-[54px] max-sm:pl-3.5" : "h-12 pl-3 max-sm:h-[54px]"}`}
        >
          <svg
            viewBox="0 0 24 24"
            className="size-5 shrink-0 text-subtle"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.55"
            aria-hidden
          >
            {idea ? (
              <path d="M4 4h16v13H9l-5 4zM8 9h8M8 13h5" />
            ) : (
              <>
                <circle cx="12" cy="12" r="9" />
                <ellipse cx="12" cy="12" rx="4" ry="9" />
                <path d="M3 12h18" />
              </>
            )}
          </svg>
          <input
            ref={inputRef}
            aria-label={idea ? "Describe your idea" : "Enter your domain"}
            aria-invalid={!!error}
            aria-describedby={error ? id : undefined}
            name={idea ? "description" : "domain"}
            value={idea ? description : domain}
            disabled={busy}
            maxLength={idea ? 600 : undefined}
            onChange={(e) => {
              if (idea) setDescription(e.target.value);
              else setDomain(e.target.value);
              reset();
            }}
            autoFocus={autoFocus}
            autoComplete={idea ? "off" : "url"}
            autoCapitalize={idea ? "sentences" : "none"}
            autoCorrect={idea ? "on" : "off"}
            spellCheck={idea}
            inputMode={idea ? "text" : "url"}
            enterKeyHint="search"
            placeholder={idea ? "Describe your idea" : "Enter your domain"}
            className="min-w-0 flex-1 bg-transparent px-3 text-base outline-none placeholder:text-subtle focus-visible:outline-none!"
          />
          <button
            type="submit"
            disabled={busy}
            title={idea ? "Continue" : "Find matches"}
            aria-label={idea ? "Continue" : "Find matches"}
            className="grid h-full aspect-square shrink-0 place-items-center rounded-md bg-accent text-white transition-colors hover:bg-accent-dark"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="size-5" aria-hidden>
              <path d="M4 12h16m-7-7 7 7-7 7" />
            </svg>
          </button>
        </form>
        {big && (
          <div className="grid gap-3 max-sm:gap-2.5 min-[370px]:max-sm:grid-cols-[1.05fr_1fr] sm:grid-cols-[1.21fr_1fr] sm:gap-[15px]">
            <button
              type="button"
              onClick={copy}
              className="inline-flex h-13 items-center justify-center gap-2.5 rounded-[10px] max-sm:rounded-xl bg-[#0e1011] text-base max-sm:h-12 max-sm:gap-2 max-sm:text-sm font-medium text-white transition-colors hover:bg-[#292c2e] sm:h-[55px] sm:text-lg"
            >
              <svg
                viewBox="0 0 20 20"
                className="size-[19px] max-sm:size-4"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                aria-hidden
              >
                {copied ? (
                  <path d="m3 10 5 5 9-10" />
                ) : (
                  <>
                    <rect x="7" y="7" width="10" height="10" rx="2" />
                    <path d="M5 13a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2" />
                  </>
                )}
              </svg>
              <span aria-live="polite">{copied ? "Prompt copied" : "Copy agent prompt"}</span>
            </button>
            <Link
              href="/programs"
              className={secondaryAction}
            >
              See all {programCount} programs
            </Link>
          </div>
        )}
      </div>
      {busy && (
        <p className="mt-3 text-sm text-muted" role="status">
          Checking your idea against program requirements…
        </p>
      )}
      {failure && (
        <p className="mt-2 text-sm text-danger" role="alert">
          {failure}
        </p>
      )}
      {error && (
        <p id={id} className="mt-2 text-sm text-danger" role="alert">
          {error}
        </p>
      )}
      {manual && (
        <label className="mt-3 block text-left text-sm">
          Copy this prompt manually
          <textarea
            readOnly
            value={manual}
            onFocus={(e) => e.target.select()}
            className="mt-2 h-32 w-full rounded-lg border border-line p-3"
          />
        </label>
      )}
      {big && (
        <div className="mt-5 max-sm:mt-4 text-center text-sm leading-relaxed text-muted">
          <p className="mx-auto max-w-[470px] text-sm leading-[1.5] sm:text-base sm:leading-[1.56]">
            Paste the prompt into Cursor, Claude Code or Codex. It finds programs you qualify for and drafts your
            application. You approve before anything is sent.
          </p>
          {idea && <p className="mt-2 text-xs">Leave out confidential details when describing your idea.</p>}
          <button
            type="button"
            disabled={busy}
            className={`${secondaryAction} mt-4 w-full px-4 sm:w-auto sm:min-w-60 sm:px-6`}
            onClick={() => {
              setIdea(!idea);
              reset();
              inputRef.current?.focus();
            }}
          >
            {idea ? "Use your domain" : "Describe your idea"}
          </button>
        </div>
      )}
    </div>
  );
}
