import { AUTHOR } from "../brand";
import type { Alert } from "../alerts";
import { LIFETIME, MONTHLY } from "../credit-packs";
import { SITE } from "../site";

type Email = {
  subject: string;
  title: string;
  intro: string;
  note: string;
  action?: { label: string; path: string };
  rows?: [string, string][];
  programs?: { name: string; detail: string; label: string; urgent: boolean; path: string }[];
  /** Path that turns this kind of email off. */
  unsubscribe?: { page: string; oneClick: string };
  /** Pictures come from scripts/email-art. */
  steps?: { title: string; body: string; image: string; alt: string }[];
};

const escape = (value: string) => value.replace(/[&<>"']/g, (c) =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

// Inline styles and presentation tables keep the layout legible in email clients without web fonts. Every
// image has text that stands in for it, because many inboxes block images at first.
function compose({ subject, title, intro, note, action, rows, steps, programs, unsubscribe }: Email) {
  const url = (path: string) => new URL(path, SITE.url).href;
  const href = action && url(action.path);
  const support = url("/contact");
  const name = escape(SITE.name);
  const text = [
    SITE.name, title, intro, rows?.map(([label, value]) => label + "  " + value).join("\n"),
    programs?.map((p) => `${p.label}: ${p.name}\n${p.detail}\n${url(p.path)}`).join("\n\n"),
    steps?.map(({ title, body }, i) => `${i + 1}. ${title}\n${body}`).join("\n\n"),
    action && action.label + "  " + href, note, "Help  " + support,
    unsubscribe && "Turn off these emails  " + url(unsubscribe.page),
    `Built by ${AUTHOR.name}  ${AUTHOR.github}`,
  ].filter(Boolean).join("\n\n");
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escape(subject)}</title></head>
<body style="margin:0;background:#f7f7f5;color:#171715;font:16px/1.55 Arial,Helvetica,sans-serif">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${escape(intro)}</div>
<table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr><td align="center" style="padding:32px 12px">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:530px;background:#ffffff;border:1px solid #e6e6e1;border-radius:8px;text-align:left">
<tr><td style="padding:30px 6% 0">
<img src="${escape(url("/brand/email-logo.png"))}" width="149" alt="${name}" style="display:block;border:0;width:149px;height:auto;margin-left:-4px;font:700 20px/33px Arial,Helvetica,sans-serif;color:#171715">
<h1 style="margin:28px 0 12px;font-size:27px;letter-spacing:-0.95px;line-height:1.2">${escape(title)}</h1>
<p style="margin:0;color:#41454a;line-height:1.55">${escape(intro)}</p>
${rows ? `<table width="100%" cellspacing="0" cellpadding="0" style="margin-top:20px;font-size:14px">${rows.map(([key, value]) =>
 `<tr><th align="left" scope="row" style="font-weight:400;color:#646762;padding:10px 0;border-top:1px solid #e6e6e1">${escape(key)}</th>
<td align="right" style="padding:10px 0 10px 12px;font-weight:600;border-top:1px solid #e6e6e1">${escape(value)}</td></tr>`).join("")}</table>` : ""}
${programs ? `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-top:22px">${programs.map((p) =>
 `<tr><td style="padding:14px 0;border-top:1px solid #e6e6e1"><div style="font-size:12px;font-weight:700;color:${p.urgent ? "#bd360b" : "#087552"}">${escape(p.label)}</div>
<a href="${escape(url(p.path))}" style="display:block;margin-top:3px;font-size:17px;font-weight:700;line-height:1.35;color:#171715;text-decoration:none">${escape(p.name)}</a>
<div style="margin-top:2px;font-size:14px;color:#50555e">${escape(p.detail)}</div></td></tr>`).join("")}</table>` : ""}
${steps ? steps.map(({ title, body, image, alt }, i) => `<img src="${escape(url(image))}" width="466" alt="${escape(alt)}" style="display:block;width:100%;max-width:466px;height:auto;margin-top:${i ? 30 : 28}px;border:0;border-radius:12px;background:#f6f6f3;color:#60646a;font-size:13px">
<h2 style="margin:16px 0 4px;font-size:18px;letter-spacing:-0.4px;line-height:1.3"><span style="color:#bd360b">${i + 1}.</span> ${escape(title)}</h2>
<p style="margin:0;font-size:15px;line-height:1.5;color:#50555e">${escape(body)}</p>`).join("\n") : ""}
${action && href ? `<table role="presentation" cellspacing="0" cellpadding="0" style="margin-top:24px"><tr><td bgcolor="#171715" style="border-radius:5px">
<a href="${escape(href)}" style="display:inline-block;padding:13px 20px;font:600 15px/20px Arial,Helvetica,sans-serif;color:white;text-decoration:none">${escape(action.label)} &nbsp;→</a>
</td></tr></table>` : ""}
<p style="margin:20px 0 30px;font-size:14px;line-height:1.5;color:#60646a">${escape(note)}</p>
<div style="border-top:1px solid #e6e6e1;padding:18px 0 24px;font-size:13px;color:#60646a">${name} &nbsp;·&nbsp; <a style="color:#444844" href="${escape(support)}">Contact support</a>${unsubscribe
 ? ` &nbsp;·&nbsp; <a style="color:#444844" href="${escape(url(unsubscribe.page))}">Turn off these emails</a>` : ""}</div>
</td></tr></table>
<table role="presentation" cellspacing="0" cellpadding="0" style="margin:18px auto 0"><tr>
<td valign="middle" style="padding-right:7px"><img src="${escape(url("/brand/email-github.png"))}" width="16" height="16" alt="" style="display:block;border:0;width:16px;height:16px"></td>
<td valign="middle" style="font-size:13px;line-height:20px;color:#60646a"><a style="color:#60646a;text-decoration:none" href="${AUTHOR.github}">Built by ${escape(AUTHOR.name)}</a></td>
</tr></table></td></tr></table></body></html>`;
  return { subject, html, text, ...(unsubscribe && { headers: {
    "List-Unsubscribe": `<${url(unsubscribe.oneClick)}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
  } }) };
}

export function welcomeEmail() {
  return compose({
    subject: `Welcome to ${SITE.name}`,
    title: `Welcome to ${SITE.name}`,
    intro: "Your account is ready. Go from your website to a finished application draft in three steps.",
    steps: [
      { title: "Enter your domain", image: "/brand/email-step-1.png", alt: "A website address turning into a sector, stage and country",
        body: "We read your site for your sector, stage and country. No site yet? Describe your idea instead." },
      { title: "See what you qualify for", image: "/brand/email-step-2.png", alt: "A list of accelerators and fellowships open to the founder",
        body: "Compare grants, fellowships, accelerators and VC funds by amount, equity and deadline." },
      { title: "Prepare your application", image: "/brand/email-step-3.png", alt: "An application draft that is ready to review",
        body: "We draft the answers from your profile. You check them, edit them and send them yourself." },
    ],
    action: { label: "Find my matches", path: "/" },
    note: "Your free plan includes five new applications every 30 days. No card needed. Programs shown are examples and aren’t affiliated with us.",
  });
}

export type CodePurpose = "sign-in" | "email-verification" | "forget-password";
export function codeEmail(code: string, expires: Date, purpose: CodePurpose, issued?: Date) {
  if (!/^\d{6}$/.test(code)) throw new Error("A six-digit code is required");
  const label = { "sign-in": "sign-in", "email-verification": "verification", "forget-password": "password reset" }[purpose];
  const action = {
    "sign-in": "sign in to " + SITE.name,
    "email-verification": "verify your email for " + SITE.name,
    "forget-password": "reset your " + SITE.name + " password",
  }[purpose];
  const title = "Your " + label + " code";
  const time = expires.toISOString().slice(11, 16) + " UTC";
  const minutes = issued ? Math.round((expires.getTime() - issued.getTime()) / 60_000) : 0;
  const validity = minutes > 0 && minutes <= 60
    ? "It expires in " + minutes + (minutes === 1 ? " minute." : " minutes.")
    : "It expires at " + time + ".";
  const intro = "Enter this code to " + action + ". " + validity;
  const note = "Keep this code private. If you didn’t request it, you can safely ignore this email.";
  const footer = "You received this email because someone entered your address on " + SITE.name + ".";
  const logo = new URL("/brand/logo-square-light.png", SITE.url).href;
  // Keep the digits together as selectable text, even when a mail client blocks images.
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="dark"><meta name="supported-color-schemes" content="dark">
<title>${escape(title)}</title></head>
<body style="margin:0;padding:0;background-color:#232322;color:#fff;font-family:Arial,Helvetica,sans-serif">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${escape(intro)} Keep your code private.</div>
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" bgcolor="#232322">
<tr><td align="center" style="padding:36px 5%">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:448px">
<tr><td align="left" bgcolor="#111111" style="padding:26px 9% 30px;border:1px solid #393938;border-radius:20px;color:#fff">
<table role="presentation" cellspacing="0" cellpadding="0"><tr>
<td><img src="${escape(logo)}" width="28" height="28" alt="" style="display:block;background:#fff;border-radius:7px;border:0"></td>
<td style="padding-left:9px;color:#fff;font-size:18px;font-weight:bold">${escape(SITE.name)}</td>
</tr></table>
<h1 style="margin:28px 0 10px;color:#fff;font-size:22px;line-height:1.3;letter-spacing:-.5px">${escape(title)}</h1>
<p style="margin:0 0 22px;color:#bdbdbd;font-size:16px;line-height:1.55">${escape(intro)}</p>
<table role="presentation" width="100%" cellspacing="0" cellpadding="0">
<tr><td dir="ltr" align="center" bgcolor="#242423" style="padding:20px 0 20px 8px;border-radius:14px;font:normal 34px/1.2 'Courier New',monospace;color:#fff;letter-spacing:8px;white-space:nowrap;user-select:all">${code}</td></tr>
</table>
<p style="margin:21px 0 0;color:#b5b5b5;font-size:14px;line-height:1.55">${escape(note)}</p>
</td></tr>
<tr><td align="center" style="padding:18px 4% 0;color:#aaa;font-size:13px;line-height:1.55">${escape(footer)}</td></tr>
</table></td></tr></table></body></html>`;
  return { subject: "Your " + SITE.name + " " + label + " code", html, text: [SITE.name, title, intro, code, note, footer].join("\n\n") };
}

export function subscriptionEmail() {
  return compose({
    subject: `Your ${SITE.name} Pro subscription is active`,
    title: "Your Pro subscription is active",
    intro: "Thanks for subscribing. You can start using Pro right away.",
    rows: [["Plan", "Pro"], ["Applications", `Up to ${SITE.proMonthlyApplications} a month`], ["Renews", "Every month"]],
    action: { label: "Open my dashboard", path: "/dashboard" },
    note: "Pitches to investors count too. You can manage or cancel your subscription from your dashboard.",
  });
}

function amountPaid(minorUnits: number, currency: string) {
  const formatter = new Intl.NumberFormat(currency === "INR" ? "en-IN" : "en-US", { style: "currency", currency });
  const digits = formatter.resolvedOptions().maximumFractionDigits ?? 2;
  return `${formatter.format(minorUnits / 10 ** digits)} ${currency}`;
}

export function monthlyEmail(sub?: { currency: string; recurring_pre_tax_amount: number; tax_inclusive: boolean }) {
  const price = sub?.currency && sub.currency !== "USD" && sub.recurring_pre_tax_amount > 0
    ? amountPaid(sub.recurring_pre_tax_amount, sub.currency) + (sub.tax_inclusive ? "" : " before tax")
    : MONTHLY.price + " USD";
  return compose({
    subject: `Your ${SITE.name} Pro plan is active`,
    title: "Your Pro plan is active",
    intro: "Your payment went through. Save your pitch profile so we can tailor your drafts and email you new matches.",
    rows: [["Plan", "Pro (monthly)"], ["Applications", `${MONTHLY.monthly} new programs a month`], ["Monthly price", price]],
    action: { label: "Open my dashboard", path: "/dashboard" },
    note: "Your plan renews every month until you cancel. You can cancel from Manage billing on your dashboard.",
  });
}

export function paymentEmail(credits: number | null, totalMinorUnits: number, currency = "USD") {
  const lifetime = credits === null;
  return compose({
    subject: lifetime ? `Your ${SITE.name} Lifetime access is active` : `${credits} credits added to ${SITE.name}`,
    title: lifetime ? "Lifetime access is active" : `${credits} credits added`,
    intro: lifetime ? `Your payment went through. You can now prepare applications and investor pitches for ${LIFETIME.monthly} new programs a month, for life.`
      : "Your payment went through. Use one credit for each new program you apply to. Revising a draft is free.",
    rows: [["Plan", lifetime ? "Lifetime" : `${credits} credits`], ["Amount paid", amountPaid(totalMinorUnits, currency)]],
    action: { label: "Open my dashboard", path: "/dashboard" },
    note: "This was a one-time payment. There’s no automatic renewal.",
  });
}

export function alertEmail(company: string, alerts: Alert[], token: string) {
  const closing = alerts.filter((a) => a.kind === "deadline").length;
  const fresh = alerts.length - closing;
  const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
  const summary = [fresh && count(fresh, "new match", "new matches"), closing && count(closing, "deadline coming up", "deadlines coming up")]
    .filter(Boolean).join(" and ");
  return compose({
    subject: `${summary} for ${company}`,
    title: `${summary[0].toUpperCase()}${summary.slice(1)}`,
    intro: `These fit the stage, sector and location in ${company}’s profile.`,
    programs: alerts.map(({ card, kind, when }) => ({
      name: card.name, path: `/p/${card.slug}`, urgent: kind === "deadline",
      label: kind === "deadline" ? "Closing soon" : "New", detail: [card.amount, when].filter(Boolean).join(" · "),
    })),
    action: { label: "Prepare an application", path: "/auto-apply" },
    note: "Dates and terms can change, so check the official page before you apply.",
    unsubscribe: { page: `/alerts?token=${token}`, oneClick: `/api/alerts?token=${token}` },
  });
}
