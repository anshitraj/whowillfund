"use client";

import { useState } from "react";
import { MailIcon, WhatsAppIcon } from "./channel-icons";

export function AlertSettings({ enabled, hasProfile }: { enabled: boolean; hasProfile: boolean }) {
  const [on, setOn] = useState(enabled);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);

  async function change(next: boolean) {
    setOn(next);
    setSaving(true);
    setError(false);
    const ok = await fetch("/api/alerts", {
      method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ enabled: next }),
    }).then((res) => res.ok, () => false);
    if (!ok) {
      setOn(!next);
      setError(true);
    }
    setSaving(false);
  }

  return (
    <section className="mt-5 rounded-xl border border-line bg-surface p-5">
      <label className="flex cursor-pointer items-center gap-3">
        <MailIcon className="size-5 shrink-0" />
        <span className="min-w-0 flex-1">
          <span className="block font-medium">Email alerts</span>
          <span className="mt-0.5 block text-sm text-muted">
            {hasProfile
              ? "New matches and closing deadlines, up to twice a week."
              : "Save your pitch profile above so we know which programs fit you."}
          </span>
        </span>
        <input type="checkbox" role="switch" checked={on} disabled={saving} onChange={(e) => change(e.target.checked)}
          className="size-5 shrink-0 accent-fg" />
      </label>
      {error && <p role="alert" className="mt-2 text-sm text-danger">Your choice wasn’t saved. Please try again.</p>}
      <p className="mt-4 flex items-center gap-3 border-t border-line pt-4 text-sm text-muted">
        <WhatsAppIcon className="size-5 shrink-0" /> WhatsApp alerts are coming soon.
      </p>
    </section>
  );
}
