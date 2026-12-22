"use client";

import { useState } from "react";
import { track } from "@/lib/analytics";
import { browserSupportsWebAuthn, startAuthentication, startRegistration } from "@simplewebauthn/browser";

export function PasskeyIcon() {
  return (
    <svg className="size-5 shrink-0" aria-hidden viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="9" cy="7" r="3.6" />
      <path d="M2 20v-1.5A5.5 5.5 0 0 1 7.5 13h3q1.6 0 2.9.8" />
      <circle cx="18.5" cy="12" r="3.2" />
      <path d="M18.5 15.2V22m0-4h2m-2 3h1.5" />
    </svg>
  );
}

class PasskeyError extends Error {}

export function usePasskey() {
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  async function run(action: "register" | "login" | "remove", done: () => void) {
    async function request(response?: unknown) {
      const result = await fetch("/api/passkeys", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, response }),
      });
      const data = await result.json();
      if (!result.ok) throw new PasskeyError(data.error);
      return data;
    }
    setPending(true);
    setMessage("");
    try {
      if (action !== "remove" && !browserSupportsWebAuthn())
        throw new PasskeyError("This browser doesn’t support passkeys here. Try email or Google.");
      const { options } = await request();
      if (action !== "remove") {
        const response = action === "register"
          ? await startRegistration({ optionsJSON: options })
          : await startAuthentication({ optionsJSON: options });
        await request(response);
        if (action === "register") setMessage("Passkey added. Use it next time you sign in.");
      } else setMessage("Passkeys removed. You can still sign in with email or Google.");
      done();
    } catch (error) {
      if (action === "login") {
        track("sign_in_failed", { provider: "passkey" });
        try { sessionStorage.removeItem("fs:login-start"); } catch {}
      }
      if (error instanceof PasskeyError) setMessage(error.message);
      else if (error instanceof Error && error.name === "InvalidStateError")
        setMessage("You already have a passkey on this device.");
      else setMessage("Passkey request didn’t finish. Try again or use email or Google.");
    } finally {
      setPending(false);
    }
  }
  return { run, message, pending, clearMessage: () => setMessage("") };
}

export function PasskeySettings({ enabled }: { enabled: boolean }) {
  const [active, setActive] = useState(enabled);
  const { run, message, pending } = usePasskey();
  return (
    <section className="mt-10 border-t border-line pt-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="flex items-center gap-2 font-medium"><PasskeyIcon />Passkeys</h2>
          <p className="mt-2 text-sm text-muted">Sign in with your fingerprint, face or device PIN.</p>
        </div>
        <div className="flex flex-wrap items-center gap-4">
          {active && <button type="button" disabled={pending} className="text-sm text-muted underline underline-offset-4"
            onClick={() => { if (window.confirm("Remove all passkeys for this account and sign out passkey sessions?")) void run("remove", () => setActive(false)); }}>
            Remove all
          </button>}
          <button type="button" disabled={pending} className="action"
            onClick={() => void run("register", () => setActive(true))}>
            {pending ? "Please wait…" : active ? "Add another passkey" : "Add passkey"}
          </button>
        </div>
      </div>
      {message && <p role="status" className="mt-3 text-sm text-muted">{message}</p>}
    </section>
  );
}
