"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { topics } from "@/lib/support";
import { findPack } from "@/lib/credit-packs";

const field = "mt-2 block w-full rounded-lg border border-line-strong bg-bg px-3 py-3 text-base font-normal";

export function SupportForm() {
  const params = useSearchParams();
  const requested = params.get("topic") ?? "";
  const pack = findPack(params.get("pack"));
  const [pending, setPending] = useState(false);
  const [ticket, setTicket] = useState("");
  const [error, setError] = useState("");
  if (ticket) return (
    <div className="mt-8 rounded-xl border border-line bg-surface-2 p-5" role="status">
      <h2 className="font-medium">Request received</h2>
      <p className="mt-2 text-sm text-muted">Keep this reference for follow-up. We’ll use the email you provided to reply.</p>
      <p className="mt-3 font-mono text-sm break-all">{ticket}</p>
    </div>
  );
  return (
    <form className="mt-8 space-y-5 text-sm font-medium" onSubmit={async (e) => {
      e.preventDefault();
      if (pending) return;
      const fields = Object.fromEntries(new FormData(e.currentTarget));
      setPending(true);
      setError("");
      try {
        const res = await fetch("/api/support", {
          method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(fields),
        });
        const data = await res.json();
        if (res.ok && data.id) setTicket(data.id);
        else setError(data.error || "Couldn’t save your request. Please try again.");
      } catch {
        setError("Couldn’t confirm receipt. Check your connection and try again.");
      } finally { setPending(false); }
    }}>
      <label className="block">Your email
        <input name="email" type="email" autoComplete="email" maxLength={254} required className={field} />
      </label>
      <label className="block">What do you need?
        <select name="topic" className={field} defaultValue={Object.hasOwn(topics, requested) ? requested : "general"}>
          {Object.entries(topics).map(([id, text]) => <option key={id} value={id}>{text}</option>)}
        </select>
      </label>
      <label className="block">Message
        <textarea name="message" rows={5} required minLength={5} maxLength={3000} className={field}
          defaultValue={requested === "availability" && pack ? `Please let me know when ${pack.name} is available.` : ""}
          aria-describedby="support-hint" />
      </label>
      <p id="support-hint" className="text-sm font-normal text-muted">
        For billing questions include the receipt reference. Leave out passwords, card details and private pitch materials.
      </p>
      {error && <p role="alert" className="text-danger">{error}</p>}
      <button disabled={pending} className="action action-dark w-full">{pending ? "Saving…" : "Send request"}</button>
    </form>
  );
}
