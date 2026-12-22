import { Suspense } from "react";
import Link from "next/link";
import { SupportForm } from "./support-form";

export const metadata = { title: "Contact support" };

export default function Contact() {
  return (
    <div className="mx-auto max-w-xl px-5 pt-14 pb-24">
      <h1 className="font-display text-4xl font-medium tracking-tight">Contact support</h1>
      <p className="mt-3 leading-relaxed text-muted">
        Ask about a draft, report an inaccurate listing, request a refund or manage your data.
        You can reach us here without signing in.
      </p>
      <Suspense fallback={<div className="skeleton mt-8 h-80 rounded-xl" />}><SupportForm /></Suspense>
      <p className="mt-6 flex gap-4 text-sm text-muted underline underline-offset-4">
        <Link href="/refund">Refund policy</Link><Link href="/privacy">Privacy policy</Link>
      </p>
    </div>
  );
}
