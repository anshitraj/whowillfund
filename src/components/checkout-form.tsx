"use client";

import Link from "next/link";
import { useRef } from "react";
import { checkoutAnalyticsId, track } from "@/lib/analytics";
import type { CreditPack } from "@/lib/credit-packs";

export function CheckoutForm({ pack, ready, compact = false }: { pack: CreditPack; ready: boolean; compact?: boolean }) {
  const id = useRef<HTMLInputElement>(null);
  const style = `action w-full ${!compact && pack.id === "lifetime" ? "action-dark" : ""}`;
  if (!ready) return (
    <Link className={style} href={`/contact?topic=availability&pack=${pack.id}`}>
      {compact ? `${pack.name} · Notify me` : "Notify me when available"}
    </Link>
  );
  return (
    <form method="post" action="/api/billing/checkout" onSubmit={() => {
      if (id.current) id.current.value = checkoutAnalyticsId() ?? "";
      track("checkout_clicked", { pack: pack.id });
    }}>
      <input type="hidden" name="pack" value={pack.id} />
      <input type="hidden" name="analytics_id" ref={id} />
      <button className={style} type="submit">
        {compact ? `${pack.name} · ${pack.price}` : `Get ${pack.id === "lifetime" ? "lifetime access" : pack.name}`}
      </button>
    </form>
  );
}
