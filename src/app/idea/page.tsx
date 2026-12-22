import { Suspense } from "react";
import type { Metadata } from "next";
import { IdeaForm } from "./idea-form";

export const metadata: Metadata = {
  title: "No website yet? Find idea-stage funding",
  description:
    "Describe your idea and see grants, fellowships and accelerators that fund founders before they have a product.",
};

export default function IdeaPage() {
  return (
    <div className="mx-auto max-w-2xl px-5 pt-8 pb-14 sm:pt-16 sm:pb-24">
      <p className="animate-fade-up font-mono text-xs tracking-wider text-subtle uppercase">No website yet</p>
      <h1
        className="animate-fade-up mt-3 font-display text-[27px] leading-tight font-medium tracking-tight sm:text-[44px]"
        style={{ animationDelay: "60ms" }}
      >
        Tell us what you&apos;re building.
      </h1>
      <p className="animate-fade-up mt-3 max-sm:mt-2 max-sm:text-[15px] text-muted" style={{ animationDelay: "120ms" }}>
        Tell us who it helps and where you’re based. You can edit your profile after matching.
      </p>
      <div className="animate-fade-up mt-10 max-sm:mt-6" style={{ animationDelay: "180ms" }}>
        <Suspense fallback={<div className="skeleton h-48" />}>
          <IdeaForm />
        </Suspense>
      </div>
    </div>
  );
}
