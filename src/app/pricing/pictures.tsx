import type { ReactNode } from "react";
import { MailIcon, WhatsAppIcon } from "@/components/channel-icons";
import { Lettering } from "@/components/wordmark";

/** Pictures of the product. They use made-up companies and programs, so they never show an outdated deadline. */
function Picture({ label, tint, children }: { label: string; tint: string; children: ReactNode }) {
  return (
    <div role="img" aria-label={label} className="relative h-[310px] overflow-hidden rounded-xl border border-line select-none max-sm:h-[268px]"
      style={{ background: tint }}>
      <div aria-hidden className="h-full">{children}</div>
    </div>
  );
}

const sheet = "bg-bg shadow-[0_1px_2px_#15151412,0_12px_32px_-12px_#15151430] ring-1 ring-black/5";

function EmailPicture() {
  return (
    <Picture tint="linear-gradient(135deg,#fdeee7,#f9ded2)" label="A short example pitch email to an investor, written from a founder’s own facts">
      <div className={`${sheet} absolute inset-x-6 top-6 bottom-0 rounded-t-xl max-sm:inset-x-3.5 max-sm:top-4`}>
        <div className="space-y-1.5 border-b border-line px-5 py-3 text-[13px] text-subtle max-sm:px-4 max-sm:py-2.5 max-sm:text-xs">
          <p>To <span className="ml-3 text-fg">Partner, Northline Ventures</span></p>
          <p className="truncate">Subject <span className="ml-1.5 font-medium text-fg">Ex-Stripe engineer fixing clinic no-shows</span></p>
        </div>
        <div className="space-y-2.5 px-5 pt-4 text-[14px] leading-relaxed text-fg max-sm:space-y-2 max-sm:px-4 max-sm:pt-3 max-sm:text-[13px]">
          <p>Hi Priya,</p>
          <p>
            Acme fills cancelled clinic slots by text. <mark className="rounded-sm bg-[#ffe9a8] px-0.5">14 clinics pay us, up from 5 in October.</mark>
          </p>
          <p>
            <mark className="rounded-sm bg-[#d5eee3] px-0.5">I spent four years on payments at Stripe</mark> and my co-founder ran a 30-person clinic.
          </p>
          <p>You back health software early, so is this a fit? I can send a one-page summary.</p>
        </div>
      </div>
    </Picture>
  );
}

function AnswersPicture() {
  return (
    <Picture tint="linear-gradient(135deg,#e9f0fc,#d6e3f9)" label="Example answers to accelerator application questions">
      <div className="absolute inset-x-6 top-6 space-y-3 max-sm:inset-x-3.5 max-sm:top-4 max-sm:space-y-2.5">
        {[
          ["What are you making?", "Software that texts a clinic’s waitlist when a patient cancels, so the slot gets filled."],
          ["How far along are you?", "14 paying clinics. 312 slots filled last month."],
          ["What do you know that others miss?", "Most no-shows are cancelled a day before. Clinics just don’t have time to call."],
        ].map(([q, a]) => (
          <div key={q} className={`${sheet} rounded-lg px-4 py-3 max-sm:py-2.5`}>
            <p className="text-xs font-medium text-accelerator">{q}</p>
            <p className="mt-1 text-[13px] leading-snug text-fg">{a}</p>
          </div>
        ))}
      </div>
    </Picture>
  );
}

function CheckPicture() {
  return (
    <Picture tint="linear-gradient(135deg,#f4f1fb,#e4def5)" label="A draft review that marks which facts are confirmed and which one is still missing">
      <div className={`${sheet} absolute inset-x-6 top-6 rounded-xl p-4 max-sm:inset-x-3.5 max-sm:top-4`}>
        <p className="text-sm font-medium">Checked against your profile</p>
        <ul className="mt-3 space-y-2.5 text-[13px]">
          {["14 paying clinics", "Four years at Stripe", "Raising $400K"].map((fact) => (
            <li key={fact} className="flex items-center gap-2.5">
              <span className="grid size-5 shrink-0 place-items-center rounded-full bg-[#d5eee3] text-grant">
                <svg viewBox="0 0 16 16" className="size-3"><path d="M3 8.5 6.5 12 13 4.5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" /></svg>
              </span>
              {fact}
            </li>
          ))}
        </ul>
        <div className="mt-4 rounded-lg bg-[#fdf3dc] px-3 py-2.5 text-[13px] text-fellowship">
          <p className="font-medium">Would make this stronger</p>
          <p className="mt-0.5">Add one customer’s name or a quote.</p>
        </div>
      </div>
    </Picture>
  );
}

function MailPicture() {
  return (
    <Picture tint="linear-gradient(135deg,#e6f5ee,#cfeadd)" label="An example alert email with one new match and one closing deadline">
      <div className={`${sheet} absolute inset-x-6 top-6 bottom-0 rounded-t-xl p-4 max-sm:inset-x-3.5 max-sm:top-4`}>
        <div className="flex items-center gap-2.5 text-[13px]">
          <MailIcon className="size-7 shrink-0" />
          <span className="min-w-0 flex-1 truncate font-medium">1 new match and 1 deadline</span>
          <span className="text-xs text-subtle">8:00</span>
        </div>
        <Lettering className="mt-4 h-4" />
        {[
          ["Closing soon", "Health AI Grant", "Up to $50K · Closes in 6 days", "text-accent-dark"],
          ["New", "Early Clinic Tech Fund", "$250K · No deadline", "text-grant"],
        ].map(([label, name, detail, color]) => (
          <div key={name} className="mt-3 border-t border-line pt-3">
            <p className={`text-[11px] font-semibold ${color}`}>{label}</p>
            <p className="mt-0.5 text-sm font-medium">{name}</p>
            <p className="text-xs text-muted">{detail}</p>
          </div>
        ))}
      </div>
    </Picture>
  );
}

function WhatsAppPicture() {
  return (
    <Picture tint="#efe7dc" label="A preview of a deadline alert as a WhatsApp message">
      <div className="flex items-center gap-2.5 bg-[#075e54] px-4 py-3 text-white">
        <span className="grid size-8 place-items-center rounded-full bg-white"><WhatsAppIcon className="size-5" /></span>
        <span className="text-sm font-medium">Who Will Fund</span>
      </div>
      <div className="space-y-2.5 px-4 pt-4">
        <div className="max-w-[88%] rounded-lg rounded-tl-none bg-white px-3 py-2 text-[13px] leading-snug shadow-sm">
          <p><b className="font-semibold">Health AI Grant</b> closes in 2 days. It fits Acme and gives up to $50K.</p>
          <p className="mt-1 text-right text-[11px] text-subtle">9:12</p>
        </div>
        <div className="ml-auto max-w-[72%] rounded-lg rounded-tr-none bg-[#d9fdd3] px-3 py-2 text-[13px] leading-snug shadow-sm">
          <p>Open my draft</p>
          <p className="mt-0.5 text-right text-[11px] text-subtle">9:13</p>
        </div>
      </div>
    </Picture>
  );
}

export function SoonTag() {
  return <span className="ml-1.5 inline-block rounded bg-surface-3 px-1.5 py-0.5 text-xs font-medium whitespace-nowrap text-muted">Coming soon</span>;
}

export function PlanPictures() {
  return (
    <section className="mt-16 max-sm:mt-10">
      <h2 className="section-title">What you get with a paid plan</h2>
      <div className="mt-7 grid gap-x-4 gap-y-9 max-sm:mt-4 max-sm:gap-y-7 md:grid-cols-6">
        <Item className="md:col-span-3" picture={<EmailPicture />} title="VC emails in formats that got replies">
          Our handcrafted formats come from real founder emails. One got a meeting with two a16z partners. Another got a reply
          from YC co-founder Paul Graham. Each draft is personalised with your own facts.
        </Item>
        <Item className="md:col-span-3" picture={<AnswersPicture />} title="Applications in the YC style">
          Accelerator answers follow the structure of two applications YC accepted. You get short, specific answers to edit and submit.
        </Item>
        <Item className="md:col-span-2" picture={<CheckPicture />} title="Every claim checked">
          We compare each draft with your profile and tell you what would make it stronger.
        </Item>
        <Item className="md:col-span-2" picture={<MailPicture />} title={<><MailIcon className="mr-2 inline size-5 align-[-4px]" />Email alerts</>}>
          Hear about new matches and closing deadlines, up to twice a week.
        </Item>
        <Item className="md:col-span-2" picture={<WhatsAppPicture />}
          title={<><WhatsAppIcon className="mr-2 inline size-5 align-[-4px]" />WhatsApp alerts<SoonTag /></>}>
          Lifetime members will be able to get the same alerts on their phone.
        </Item>
      </div>
      <p className="mt-8 text-xs leading-relaxed text-subtle max-sm:mt-6">
        Pictures show example companies and programs. Email and application results are as reported by the founders who shared them, and
        a good email doesn’t guarantee a reply. We aren’t affiliated with Y Combinator, a16z or WhatsApp.
      </p>
    </section>
  );
}

function Item({ picture, title, children, className }: { picture: ReactNode; title: ReactNode; children: ReactNode; className: string }) {
  return (
    <div className={className}>
      {picture}
      <h3 className="mt-4 text-lg font-medium max-sm:mt-3 max-sm:text-base">{title}</h3>
      <p className="mt-1 text-[15px] leading-relaxed text-pretty text-muted max-sm:text-sm">{children}</p>
    </div>
  );
}
