"use client";

import { useSearchParams } from "next/navigation";

export function PricingNotice() {
  const billing = useSearchParams().get("billing");
  if (!billing) return null;
  const msg =
    billing === "unconfigured"
      ? "Purchases aren’t available yet. You can still prepare your first application for free."
      : "We couldn't start checkout. Please try again in a moment.";
  return (
    <div className="mx-auto mt-8 max-w-xl rounded-xl border border-fellowship/30 bg-fellowship/5 px-4 py-3 text-center text-sm text-muted">
      {msg}
    </div>
  );
}
