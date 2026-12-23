"use client";

import { useEffect, useRef, useState } from "react";
import { usePasskey, PasskeyIcon } from "@/components/passkeys";
import { track, type LoginProvider } from "@/lib/analytics";
import { readConsent } from "@/lib/consent";

function started(provider: LoginProvider) {
  track("sign_in_started", { provider });
  if (readConsent()?.analytics) {
    try { sessionStorage.setItem("fs:login-start", provider); } catch {}
  }
}

const GOOGLE_ERRORS = {
  cancelled: "Google sign-in was cancelled. You can try again.",
  failed: "We couldn’t sign you in with Google. Please try again.",
};

const post = (body: { email: string } | { code: string }) => fetch("/api/auth/email", {
  method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
});

export function LoginButtons({ next, googleError }: { next: string; googleError?: keyof typeof GOOGLE_ERRORS }) {
  const passkey = usePasskey();
  const [pending, setPending] = useState(false);
  const [email, setEmail] = useState("");
  const [address, setAddress] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState<"send" | "verify" | null>(null);
  const [cooldown, setCooldown] = useState(0);
  const codeField = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(googleError ? GOOGLE_ERRORS[googleError] : null);
  const disabled = !!busy || pending || passkey.pending;
  useEffect(() => {
    if (googleError) track("sign_in_failed", { provider: "google" });
    // Coming back with the browser's Back button restores the page as it was left.
    const reset = () => setPending(false);
    window.addEventListener("pageshow", reset);
    return () => window.removeEventListener("pageshow", reset);
  }, [googleError]);
  useEffect(() => {
    if (address && !busy) codeField.current?.focus();
  }, [address, busy]);
  useEffect(() => {
    if (cooldown <= 0) return;
    const id = setTimeout(() => setCooldown(cooldown - 1), 1000);
    return () => clearTimeout(id);
  }, [cooldown]);

  async function emailLogin(action: "send" | "verify") {
    if (disabled || (action === "send" && cooldown > 0)) return;
    const target = address || email.trim().toLowerCase();
    passkey.clearMessage();
    setBusy(action);
    setError(null);
    if (!address) started("email");
    try {
      if (action === "send") {
        const { ok, status } = await post({ email: target });
        if (status === 429) {
          setCooldown(60);
          setError("Too many codes requested. Wait a while, or use another sign-in option.");
          return;
        }
        if (!ok) throw new Error();
        setAddress(target);
        setCode("");
        setCooldown(30);
      } else {
        const { ok, status } = await post({ code });
        if (status === 429) {
          setError("Too many attempts. Wait a minute, then request a new code.");
          return;
        }
        if (!ok) throw new Error();
        window.location.assign(next);
      }
    } catch {
      track("sign_in_failed", { provider: "email" });
      setError(action === "send" ? "We couldn’t send a code. Try again or use another sign-in option."
        : "We couldn’t verify that code. Check the latest email or request a new code.");
      if (action === "verify") setCode("");
    } finally {
      setBusy(null);
    }
  }

  function go() {
    passkey.clearMessage();
    started("google");
    setPending(true);
    setError(null);
    // A full page load: this address answers with a redirect to Google.
    window.location.assign(new URL(`/api/auth/google?next=${encodeURIComponent(next)}`, window.location.origin));
  }

  return (
    <>
      <form className="text-left" onSubmit={(e) => { e.preventDefault(); void emailLogin(address ? "verify" : "send"); }}>
        {address ? <>
          <p role="status" className="mb-4 text-sm leading-relaxed text-muted">
            Enter the code sent to <strong className="font-medium wrap-anywhere text-fg">{address}</strong>.
          </p>
          <label htmlFor="login-code" className="block text-sm font-medium">Sign-in code</label>
          <input key="code" ref={codeField} id="login-code" required type="text" autoComplete="one-time-code"
            inputMode="numeric" pattern="[0-9]{6}" maxLength={6} placeholder="000000" disabled={disabled}
            className="mt-2 h-12 w-full rounded-lg border border-line-strong px-4 text-center font-mono text-xl tracking-[0.35em] outline-none focus:border-fg"
            value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))} />
        </> : <>
          <label htmlFor="login-email" className="block text-sm font-medium">Enter your email</label>
          <input key="email" type="email" id="login-email" required autoComplete="email" autoCapitalize="none"
            spellCheck={false} disabled={disabled} maxLength={254} placeholder="name@email.com"
            className="mt-2 h-12 w-full rounded-lg border border-line-strong px-3.5 text-base outline-none placeholder:text-subtle focus:border-fg"
            value={email} onChange={(e) => setEmail(e.target.value)} />
        </>}
        <button type="submit" disabled={disabled || (address ? code.length !== 6 : cooldown > 0)}
          className="action action-dark mt-3 h-12 w-full disabled:opacity-60">
          {busy === "send" ? "Sending code…" : busy === "verify" ? "Signing in…" : address ? "Sign in" :
            cooldown ? `Try again in ${cooldown}s` : "Continue with email"}
        </button>
        {error && <p role="alert" className="mt-3 text-sm text-danger">{error}</p>}
        {address && <div className="mt-2 flex justify-between gap-2 text-sm">
          <button type="button" className="min-h-10 hover:underline" disabled={disabled} onClick={() => {
            setAddress(""); setCode(""); setError(null); setCooldown(0);
          }}>Change email</button>
          <button type="button" className="min-h-10 hover:underline disabled:text-subtle" disabled={disabled || cooldown > 0}
            onClick={() => void emailLogin("send")}>{cooldown ? `Resend in ${cooldown}s` : "Resend code"}</button>
        </div>}
      </form>
      <div className="my-5 flex items-center gap-4 text-xs text-subtle"><span className="h-px flex-1 bg-line" />or<span className="h-px flex-1 bg-line" /></div>
      <button
        type="button"
        onClick={go}
        disabled={disabled}
        className="flex h-12 w-full items-center justify-center gap-3 rounded-lg border border-line-strong text-[15px] font-medium hover:bg-surface-2 disabled:opacity-60"
      >
        <svg viewBox="0 0 24 24" className="size-5" aria-hidden>
          <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.4h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.3-2.1 3.5-5.2 3.5-8.7Z" />
          <path fill="#34A853" d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.1 0-5.8-2.1-6.7-5H1.3v3.1A12 12 0 0 0 12 24Z" />
          <path fill="#FBBC05" d="M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.6H1.3a12 12 0 0 0 0 10.8l4-3.1Z" />
          <path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.3 6.6l4 3.1c.9-2.9 3.6-4.9 6.7-4.9Z" />
        </svg>
        {pending ? "Redirecting to Google…" : "Continue with Google"}
      </button>
      <button
        type="button"
        className="mt-3 flex h-12 w-full items-center justify-center gap-3 rounded-lg border border-line-strong text-[15px] font-medium hover:bg-surface-2 disabled:opacity-60"
        onClick={() => { setError(null); started("passkey"); void passkey.run("login", () => window.location.assign(next)); }}
        disabled={disabled}
      >
        <PasskeyIcon />
        {passkey.pending ? "Waiting for your passkey…" : "Continue with passkey"}
      </button>
      {!disabled && !error && passkey.message && <p role="alert" className="mt-3 text-sm text-danger">{passkey.message}</p>}
    </>
  );
}
