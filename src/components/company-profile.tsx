"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import type { Company } from "@/lib/auto-apply";
import { readJson } from "@/lib/read-json";
import { Water } from "./water";
import { normalizeDomain } from "@/lib/analyze/domain";
import { DeckImport } from "@/app/auto-apply/deck-import";
import { STAGES, STAGE_LABEL, REGIONS, REGION_LABEL, SECTORS, SECTOR_LABEL } from "@/lib/types";
import { isPitchVideoUrl } from "@/lib/pitch-video";

function CompanyIcon({ website, name }: { website: string; name: string }) {
  const domain = normalizeDomain(website);
  const [loaded, setLoaded] = useState<{ domain: string; urls: string[] }>();
  useEffect(() => {
    if (!domain) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const r = await fetch("/api/company/logo?domain=" + encodeURIComponent(domain), { signal: controller.signal });
        const data = await r.json();
        if (r.ok && !controller.signal.aborted) setLoaded({ domain, urls: data.icons });
      } catch { /* Keep the company initial. */ }
    }, 550);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [domain]);
  const src = loaded && loaded.domain === domain ? loaded.urls[0] : null;
  return (
    <span className="grid size-12 shrink-0 place-items-center overflow-hidden rounded-lg border border-line bg-white font-display text-xl font-medium" aria-hidden>
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img alt="" referrerPolicy="no-referrer" className="size-8 object-contain" src={src}
          onError={() => setLoaded((prev) => prev && { ...prev, urls: prev.urls.slice(1) })} />
      ) : (name || domain || "F").trim().slice(0, 1).toUpperCase()}
    </span>
  );
}

type Account = { email: string; name: string | null };
type Props = {
  account: Account;
  initial: Company | null;
  openInitially?: boolean;
  onSaved?: (profile: Company) => void;
  fallback?: Company;
};

function initialFields(account: Account, fallback?: Company): Company {
  const blank: Company = {
    name: "", website: "", oneLiner: "", stage: "", region: "", sectors: [],
    founders: "", traction: "", useOfFunds: "", links: "", founderName: account.name || "",
  };
  if (fallback) return { ...blank, ...fallback };
  try {
    const old = JSON.parse(localStorage.getItem("fs:application:" + account.email.toLowerCase()) || "null");
    const p = old?.profile ?? JSON.parse(localStorage.getItem("fs:profile") || "null");
    if (p) return { ...blank, ...old?.extra, name: p.name || "", website: p.domain || "",
      oneLiner: p.oneLiner || "", stage: p.stage || blank.stage, region: p.region || blank.region, sectors: p.sectors || [] };
  } catch {}
  return blank;
}

const control = "mt-1.5 block min-h-11 w-full min-w-0 resize-y rounded-md border border-line-strong bg-white/85 px-3 py-2 text-base font-normal text-fg outline-none focus:border-fg sm:text-sm";

function ProfileDialog({ initial, account, onSaved, fallback, close }: Props & { close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const scroll = useRef<HTMLDivElement>(null);
  const [company, setCompany] = useState(() => initial ?? initialFields(account, fallback));
  const [review, setReview] = useState(!!initial);
  const [imported, setImported] = useState(false);
  const [busy, setBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { dialog.close(); document.body.style.overflow = overflow; };
  }, []);
  function changeStep(next: boolean) {
    setReview(next);
    setError("");
    scroll.current?.scrollTo(0, 0);
  }
  function field(key: Exclude<keyof Company, "sectors">, label: string, hint = "", rows = 0, maxLength = 2000) {
    const props = {
      className: control, placeholder: hint, maxLength,
      value: company[key] ?? "",
      onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
        setCompany({ ...company, [key]: e.target.value }),
    };
    return <label className="block min-w-0 text-sm font-medium">{label}
      {rows ? <textarea rows={rows} {...props} /> : <input {...props} />}
    </label>;
  }
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy || saving) return;
    if (!review) return changeStep(true);
    setError("");
    if (!company.name.trim() || !company.founderName?.trim() || !company.oneLiner.trim())
      return setError("Add your name, company name and one-line description.");
    if (company.website && !normalizeDomain(company.website)) return setError("Check the company website.");
    if (company.videoUrl && !isPitchVideoUrl(company.videoUrl)) return setError("Use a Google Drive, YouTube or Loom video link.");
    if (company.deckUrl && !/^https:\/\/[^\s]+$/.test(company.deckUrl)) return setError("Use an HTTPS link for your deck.");
    setSaving(true);
    try {
      const response = await fetch("/api/company", {
        method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(company),
      });
      const data = await readJson(response);
      if (!response.ok) throw new Error(data.error);
      onSaved?.(data.company);
      close();
    } catch (e) {
      setError(e instanceof Error && !(e instanceof SyntaxError) ? e.message : "Couldn’t save your changes. Try again.");
    } finally { setSaving(false); }
  }
  return (
    <dialog ref={ref} aria-labelledby="company-dialog-title" onCancel={(e) => { e.preventDefault(); if (!saving) close(); }}
      className="m-auto w-[min(36rem,calc(100%-1.5rem))] max-w-none rounded-xl border border-white/70 bg-white/90 p-0 text-fg shadow-xl backdrop-blur-2xl backdrop:bg-black/30 backdrop:backdrop-blur-sm">
      <form onSubmit={submit} className="flex max-h-[90dvh] flex-col">
        <header className="flex shrink-0 items-center gap-3 border-b border-line p-5 sm:px-7">
          <CompanyIcon website={company.website} name={company.name} />
          <div className="flex-1">
            <p className="text-xs text-muted">{review ? "02 / Review" : "01 / Company"}</p>
            <h2 id="company-dialog-title" className="font-display text-xl font-semibold tracking-tight">
              {review ? "Review your pitch profile" : "Tell us about your startup"}
            </h2>
          </div>
          <button type="button" disabled={saving} aria-label="Close profile" className="size-10 text-xl" onClick={close}>×</button>
        </header>
        <div ref={scroll} className="min-h-0 space-y-4 overflow-y-auto overscroll-contain p-5 sm:px-7">
          {imported && review && <p role="status" className="text-sm text-grant">Deck read. Check every detail before saving.</p>}
          <div className="grid gap-4 sm:grid-cols-2">
            {field("founderName", "Your name", "Full name", 0, 120)}
            {field("name", "Company name", "Startup name", 0, 120)}
          </div>
          {field("website", "Company website", "example.com · optional", 0, 200)}
          {!review ? (
            <DeckImport busy={busy} setBusy={setBusy} onImport={(patch) => {
              setCompany((prev) => ({ ...prev, ...patch, name: prev.name.trim() || patch.name || "",
                website: prev.website.trim() || patch.website || "" }));
              setImported(true);
              changeStep(true);
            }} />
          ) : <>
            {field("oneLiner", "What you do and who it’s for", "We help …", 2, 400)}
            <div className="grid grid-cols-2 gap-3 text-sm font-medium [&>label]:min-w-0">
              <label>Stage<select className={control} value={company.stage} onChange={(e) => setCompany({ ...company, stage: e.target.value })}>
                <option value="">Select stage</option>
                {STAGES.map((s) => <option value={s} key={s}>{STAGE_LABEL[s]}</option>)}
              </select></label>
              <label>Based in<select className={control} value={company.region} onChange={(e) => setCompany({ ...company, region: e.target.value })}>
                <option value="">Select region</option>
                {REGIONS.map((s) => <option value={s} key={s}>{REGION_LABEL[s]}</option>)}
              </select></label>
            </div>
            <details className="border-b border-line pb-3 text-sm">
              <summary className="cursor-pointer">Sectors · {company.sectors.map((s) => SECTOR_LABEL[s as keyof typeof SECTOR_LABEL] || s).join(", ") || "Select up to four"}</summary>
              <div className="mt-3 grid grid-cols-2 gap-2">
                {SECTORS.map((s) => {
                  const selected = company.sectors.includes(s);
                  return <label key={s} className="flex items-center gap-2">
                    <input type="checkbox" className="size-4 accent-fg" disabled={!selected && company.sectors.length >= 4}
                      checked={selected} onChange={() => setCompany({ ...company, sectors: selected ? company.sectors.filter((v) => v !== s) : [...company.sectors, s] })} />
                    {SECTOR_LABEL[s]}
                  </label>;
                })}
              </div>
            </details>
            {field("founders", "Founders", "Names, roles and experience", 2, 3000)}
            {field("team", "Other team members", "Names and roles, one per line", 2, 3000)}
            {field("traction", "Traction", "Actual results with dates, one per line", 2, 3000)}
            {field("round", "Amount you’re raising", "Include currency", 0, 160)}
            <details open={imported || undefined} className="space-y-3 border-y border-line py-3">
              <summary className="cursor-pointer text-sm font-medium">Track record, market and funding details</summary>
              {field("credential", "Founding team track record", "", 2, 350)}
              {field("growth", "Growth rate and period", "", 0, 250)}
              {field("customers", "Customers, pilots or partnerships", "", 2, 700)}
              {field("whyNow", "Why now", "", 2, 750)}
              {field("milestones", "Milestones and dates", "", 3, 1600)}
              {field("competitors", "Competitors and differences", "", 2, 750)}
              {field("risk", "Main risk", "", 2, 500)}
              {field("useOfFunds", "Use of funds", "", 2)}
              {field("budget", "Budget", "", 2, 900)}
            </details>
            {field("deckUrl", "Shareable pitch deck link", "https://drive.google.com/…", 0, 2048)}
            {field("videoUrl", "Pitch video", "Google Drive, YouTube or Loom", 0, 2048)}
            {field("links", "Product and team links", "Demo, GitHub or LinkedIn", 2, 1000)}
            {field("contactEmail", "Email for applications", "name@company.com", 0, 254)}
            {field("availability", "Two meeting windows", "Include dates and time zone", 0, 200)}
            <p className="text-xs leading-relaxed text-muted">Only the approved text and links are saved. Updating your profile leaves existing drafts untouched.</p>
          </>}
        </div>
        <footer className="shrink-0 space-y-3 border-t border-line bg-white/70 p-4 sm:px-7">
          {error && <p role="alert" className="text-sm text-danger">{error}</p>}
          <div className="flex items-center justify-between gap-3">
            {review && <button type="button" className="text-sm underline underline-offset-4" onClick={() => changeStep(false)}>Back to deck</button>}
            <button type="submit" className="action action-dark relative isolate flex-1 aria-busy:cursor-progress" aria-busy={saving || busy} disabled={saving || busy}>
              {(saving || busy) && <Water seconds={saving ? 2 : 5} />}
              {saving ? "Saving…" : busy ? "Reading deck…" : review ? "Save profile" : "Review details →"}
            </button>
          </div>
        </footer>
      </form>
    </dialog>
  );
}

// Dodo may return the browser a few seconds before its signed event arrives.
export function PaymentRefresh() {
  const router = useRouter();
  useEffect(() => {
    let checks = 0;
    const timer = setInterval(() => {
      router.refresh();
      if (++checks === 10) clearInterval(timer);
    }, 3000);
    return () => clearInterval(timer);
  }, [router]);
  return null;
}

const subscribe = () => () => {};
export function CompanyProfile(props: Props) {
  const mounted = useSyncExternalStore(subscribe, () => true, () => false);
  const router = useRouter();
  const [profile, setProfile] = useState(props.initial);
  const [open, setOpen] = useState(!!props.openInitially);
  const [saved, setSaved] = useState(false);
  return (
    <section className="min-w-0 rounded-xl border border-line bg-surface p-5">
      <div className="flex flex-wrap items-center gap-4">
        {profile && <CompanyIcon website={profile.website} name={profile.name} />}
        <div className="min-w-0 flex-1 basis-36">
          <h2 className="font-display text-lg font-semibold wrap-anywhere">{profile?.name || "Your pitch profile"}</h2>
          <p className="mt-1 text-sm wrap-anywhere text-muted">
            {profile ? [profile.founderName, profile.website?.replace(/^https?:\/\//, "")].filter(Boolean).join(" · ") : "Add your details once to reuse them across applications."}
          </p>
        </div>
        <button className="action" onClick={() => setOpen(true)}>{profile ? "Edit profile" : "Set up profile"}</button>
      </div>
      {profile && <p className="mt-4 border-t border-line pt-3 text-sm leading-relaxed wrap-anywhere text-muted">{profile.oneLiner}</p>}
      {saved && <p role="status" className="mt-2 text-sm text-grant">Profile saved. You can edit it anytime.</p>}
      {mounted && open && <ProfileDialog {...props} initial={profile} close={() => setOpen(false)} onSaved={(value) => {
        setProfile(value);
        setSaved(true);
        props.onSaved?.(value);
        router.refresh();
      }} />}
    </section>
  );
}
