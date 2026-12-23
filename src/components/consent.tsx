"use client";

import { Analytics } from "@vercel/analytics/next";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import { stopAnalytics, track } from "@/lib/analytics";
import { onOpenConsentSettings, openConsentSettings, readConsent, saveConsent, subscribeConsent } from "@/lib/consent";

/** undefined = not read yet (server / before hydration), null = no choice made. */
const useConsent = () => useSyncExternalStore(subscribeConsent, readConsent, () => undefined);

export function LoginCompleted({ provider }: { provider: "primary" | "passkey" }) {
  useEffect(() => {
    try {
      const method = sessionStorage.getItem("fs:login-start");
      if (method !== "passkey" && method !== "google" && method !== "email") return;
      if ((method === "passkey") !== (provider === "passkey")) return;
      sessionStorage.removeItem("fs:login-start");
      track("sign_in_completed", { provider: method });
    } catch {}
  }, [provider]);
  return null;
}

function PageViews() {
  const path = usePathname();
  const previous = useRef<string | null>(null);
  useEffect(() => {
    // Count failures without error messages, stack traces or request data.
    let count = 0;
    const exception = () => { if (count++ < 5) track("client_error", { kind: "exception" }); };
    const rejection = () => { if (count++ < 5) track("client_error", { kind: "unhandled_rejection" }); };
    window.addEventListener("error", exception);
    window.addEventListener("unhandledrejection", rejection);
    return () => {
      window.removeEventListener("error", exception);
      window.removeEventListener("unhandledrejection", rejection);
    };
  }, []);
  useEffect(() => {
    if (path === previous.current) return;
    previous.current = path;
    track("$pageview", {});
  }, [path]);
  return <Analytics beforeSend={(e) => readConsent()?.analytics ? { ...e, url: e.url.split(/[?#]/)[0] } : null} />;
}

export function ConsentManager() {
  const consent = useConsent();
  const [settings, setSettings] = useState(false);
  const [analytics, setAnalytics] = useState(false);
  const titleId = useId();
  useEffect(() => {
    if (consent !== undefined && !consent?.analytics) stopAnalytics();
  }, [consent]);

  useEffect(
    () =>
      onOpenConsentSettings(() => {
        setAnalytics(readConsent()?.analytics ?? false);
        setSettings(true);
      }),
    [],
  );

  const choose = (value: boolean) => {
    saveConsent(value);
    setSettings(false);
  };

  if (consent === null && !settings) {
    return (
      <aside aria-label="Privacy choices" className="fixed inset-x-0 bottom-0 z-50 border-t border-line bg-bg">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-5 py-3 text-[13px] max-sm:gap-1.5 max-sm:py-2.5 max-sm:text-xs text-muted md:flex-row md:items-center md:justify-between">
          <p>
            We save your profile on this device. Allow analytics to help us improve searches and applications?{" "}
            <Link href="/privacy" className="underline underline-offset-2">
              Privacy policy
            </Link>
          </p>
          <div className="flex shrink-0 items-center gap-2">
            <button onClick={openConsentSettings} className="mr-auto py-2 hover:text-fg md:mr-3">
              Customize
            </button>
            <button
              onClick={() => choose(false)}
              className="h-10 max-sm:h-9 rounded-lg border border-line-strong px-3 font-medium text-fg hover:bg-surface-2"
            >
              Reject all
            </button>
            <button
              onClick={() => choose(true)}
              className="h-10 max-sm:h-9 rounded-lg bg-fg px-3 font-medium text-bg hover:opacity-85"
            >
              Accept all
            </button>
          </div>
        </div>
      </aside>
    );
  }

  return (
    <>
      {consent?.analytics && <Suspense fallback={null}><PageViews /></Suspense>}
      {settings && (
        <div
          role="dialog"
          aria-modal="false"
          aria-labelledby={titleId}
          className="animate-fade-up fixed inset-x-0 bottom-0 z-50 p-3 sm:inset-x-auto sm:bottom-5 sm:left-5 sm:max-w-[365px] sm:p-0"
        >
          <div className="max-h-[85dvh] overflow-auto rounded-xl border border-line bg-bg p-4 shadow-[0_4px_28px_rgba(0,0,0,.08)]">
            <div className="flex items-center justify-between gap-3">
              <h2 id={titleId} className="font-display text-[15px] font-medium tracking-tight text-fg">
                Cookie settings
              </h2>
              <button
                type="button"
                onClick={() => setSettings(false)}
                aria-label="Close"
                className="grid size-7 place-items-center rounded-full text-subtle transition-colors hover:bg-surface-3 hover:text-fg"
              >
                <svg viewBox="0 0 16 16" className="size-3.5" aria-hidden>
                  <path d="m4 4 8 8M12 4l-8 8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                </svg>
              </button>
            </div>

            <ul className="mt-4 space-y-3">
              <Category
                title="Essential"
                body="Keeps you signed in and remembers your startup profile on this device. Always on."
                checked
                disabled
              />
              <Category
                title="Analytics"
                body="Vercel counts page views. PostHog uses a random browser ID to measure searches, drafts and purchases. No session recordings or form contents."
                checked={analytics}
                onChange={setAnalytics}
              />
            </ul>

            <div className="mt-3 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => choose(false)}
                className="h-10 rounded-lg border border-line-strong text-[13px] font-medium text-fg transition-colors hover:bg-surface-3"
              >
                Reject all
              </button>
              <button
                type="button"
                onClick={() => choose(analytics)}
                className="h-10 rounded-lg bg-fg text-[13px] font-medium text-bg transition-opacity hover:opacity-85"
              >
                Save choices
              </button>
            </div>

            <div className="mt-3 flex items-center gap-4 text-xs text-subtle">
              <Link href="/privacy" className="underline-offset-4 transition-colors hover:text-fg hover:underline">
                Privacy policy
              </Link>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function Category({
  title,
  body,
  checked,
  disabled,
  onChange,
}: {
  title: string;
  body: string;
  checked: boolean;
  disabled?: boolean;
  onChange?: (v: boolean) => void;
}) {
  const id = useId();
  return (
    <li className="flex items-start justify-between gap-4 rounded-xl border border-line bg-surface-2 p-3">
      <label htmlFor={id} className="min-w-0">
        <span className="block text-[13px] font-medium text-fg">{title}</span>
        <span className="mt-0.5 block text-xs leading-relaxed text-muted">{body}</span>
      </label>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange?.(!checked)}
        className={`relative mt-0.5 h-5 w-9 shrink-0 rounded-full transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
          checked ? "bg-grant" : "bg-surface-3 ring-1 ring-line-strong"
        }`}
      >
        <span
          className={`absolute top-0.5 left-0.5 size-4 rounded-full bg-white shadow transition-transform ${checked ? "translate-x-4" : ""}`}
        />
      </button>
    </li>
  );
}

/** Footer link that reopens the settings panel. */
export function CookieSettingsLink({ className = "" }: { className?: string }) {
  return (
    <button type="button" onClick={openConsentSettings} className={className}>
      Cookie settings
    </button>
  );
}
