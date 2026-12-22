"use client";

/** Cookie / storage consent, kept in localStorage and shared via a tiny external store. */

export interface Consent {
  v: 2;
  /** Optional page views and product analytics. */
  analytics: boolean;
  /** ISO time the choice was made. */
  at: string;
}

const KEY = "fs:consent";
const CHANGE = "fs:consent-change";
const OPEN = "fs:consent-open";

let cached: { raw: string | null; value: Consent | null } = { raw: null, value: null };
let inMemory: Consent | undefined;

export function readConsent(): Consent | null {
  if (inMemory) return inMemory;
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(KEY);
  } catch {
    return null;
  }
  if (raw === cached.raw) return cached.value;
  let value: Consent | null = null;
  try {
    const parsed = raw ? (JSON.parse(raw) as Partial<Consent>) : null;
    // A previous refusal still applies. Ask again before expanding page-view-only consent.
    if (parsed?.v === 2 && typeof parsed.analytics === "boolean") value = parsed as Consent;
    else if (parsed && Number(parsed.v) === 1 && parsed.analytics === false)
      value = { v: 2, analytics: false, at: parsed.at ?? "" };
  } catch {
    value = null;
  }
  cached = { raw, value };
  return value;
}

export function saveConsent(analytics: boolean) {
  const value: Consent = { v: 2, analytics, at: new Date().toISOString() };
  try {
    localStorage.setItem(KEY, JSON.stringify(value));
    inMemory = undefined;
  } catch {
    // Private mode: the choice lasts for this page view only.
    inMemory = value;
  }
  window.dispatchEvent(new Event(CHANGE));
}

export function subscribeConsent(cb: () => void) {
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY || e.key === null) {
      inMemory = undefined;
      cb();
    }
  };
  window.addEventListener(CHANGE, cb);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(CHANGE, cb);
    window.removeEventListener("storage", onStorage);
  };
}

/** Reopen the settings panel (footer "Cookie settings" link). */
export function openConsentSettings() {
  window.dispatchEvent(new Event(OPEN));
}

export function onOpenConsentSettings(cb: () => void) {
  window.addEventListener(OPEN, cb);
  return () => window.removeEventListener(OPEN, cb);
}
