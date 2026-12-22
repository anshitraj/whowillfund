"use client";

import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { useIdea } from "@/components/use-idea";

export function IdeaForm() {
  const sp = useSearchParams();
  const [idea, setIdea] = useState((sp.get("desc") || "").slice(0, 600));
  const { submitIdea, busy, failure, clearFailure } = useIdea();
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submitIdea(idea);
      }}
    >
      <label htmlFor="idea" className="font-medium">
        Describe your idea
      </label>
      <textarea
        id="idea"
        value={idea}
        onChange={(e) => {
          setIdea(e.target.value);
          clearFailure();
        }}
        disabled={busy}
        maxLength={600}
        rows={5}
        placeholder="We’re building bookkeeping software that turns bank statements into reports for accountants in India."
        className="mt-2 block w-full resize-y rounded-xl border border-line-strong p-4 leading-relaxed placeholder:text-subtle"
      />
      <p className="mt-2 text-sm text-muted">
        AI will suggest your sector, stage and location. Leave out confidential details.
      </p>
      {failure && (
        <p role="alert" className="mt-4 text-sm text-danger">
          {failure}
        </p>
      )}
      <button disabled={busy} className="action action-primary mt-6 disabled:opacity-60">
        {busy ? "Finding matches…" : "Find matches →"}
      </button>
    </form>
  );
}
