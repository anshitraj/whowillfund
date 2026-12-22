import { AUTHOR } from "../brand";
import { SITE } from "../site";

type Email = {
  subject: string;
  title: string;
  intro: string;
  note: string;
  action?: { label: string; path: string };
  code?: string;
  rows?: [string, string][];
  /** Pictures come from scripts/email-art. */
  steps?: { title: string; body: string; image: string; alt: string }[];
};

const escape = (value: string) => value.replace(/[&<>"']/g, (c) =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

// Inline styles and presentation tables keep the layout legible in email clients without web fonts. Every
// image has text that stands in for it, because many inboxes block images at first.
function compose({ subject, title, intro, note, action, code, rows, steps }: Email) {
  const url = (path: string) => new URL(path, SITE.url).href;
  const href = action && url(action.path);
  const support = url("/contact");
  const name = escape(SITE.name);
  const text = [
    SITE.name, title, intro, code, rows?.map(([label, value]) => label + "  " + value).join("\n"),
    steps?.map(({ title, body }, i) => `${i + 1}. ${title}\n${body}`).join("\n\n"),
    action && action.label + "  " + href, note, "Help  " + support,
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
${code ? `<div dir="ltr" style="margin-top:24px;padding:19px 0;background:#f6f6f3;border:1px solid #e9e9e4;border-radius:6px;text-align:center;font:bold 32px/1.2 'Courier New',monospace;letter-spacing:6px;user-select:all">${escape(code)}</div>` : ""}
${rows ? `<table width="100%" cellspacing="0" cellpadding="0" style="margin-top:20px;font-size:14px">${rows.map(([key, value]) =>
 `<tr><th align="left" scope="row" style="font-weight:400;color:#646762;padding:10px 0;border-top:1px solid #e6e6e1">${escape(key)}</th>
<td align="right" style="padding:10px 0 10px 12px;font-weight:600;border-top:1px solid #e6e6e1">${escape(value)}</td></tr>`).join("")}</table>` : ""}
${steps ? steps.map(({ title, body, image, alt }, i) => `<img src="${escape(url(image))}" width="466" alt="${escape(alt)}" style="display:block;width:100%;max-width:466px;height:auto;margin-top:${i ? 30 : 28}px;border:0;border-radius:12px;background:#f6f6f3;color:#60646a;font-size:13px">
<h2 style="margin:16px 0 4px;font-size:18px;letter-spacing:-0.4px;line-height:1.3"><span style="color:#bd360b">${i + 1}.</span> ${escape(title)}</h2>
<p style="margin:0;font-size:15px;line-height:1.5;color:#50555e">${escape(body)}</p>`).join("\n") : ""}
${action && href ? `<table role="presentation" cellspacing="0" cellpadding="0" style="margin-top:24px"><tr><td bgcolor="#171715" style="border-radius:5px">
<a href="${escape(href)}" style="display:inline-block;padding:13px 20px;font:600 15px/20px Arial,Helvetica,sans-serif;color:white;text-decoration:none">${escape(action.label)} &nbsp;→</a>
</td></tr></table>` : ""}
<p style="margin:20px 0 30px;font-size:14px;line-height:1.5;color:#60646a">${escape(note)}</p>
<div style="border-top:1px solid #e6e6e1;padding:18px 0 24px;font-size:13px;color:#60646a">${name} &nbsp;·&nbsp; <a style="color:#444844" href="${escape(support)}">Contact support</a></div>
</td></tr></table>
<table role="presentation" cellspacing="0" cellpadding="0" style="margin:18px auto 0"><tr>
<td valign="middle" style="padding-right:7px"><img src="${escape(url("/brand/email-github.png"))}" width="16" height="16" alt="" style="display:block;border:0;width:16px;height:16px"></td>
<td valign="middle" style="font-size:13px;line-height:20px;color:#60646a"><a style="color:#60646a;text-decoration:none" href="${AUTHOR.github}">Built by ${escape(AUTHOR.name)}</a></td>
</tr></table></td></tr></table></body></html>`;
  return { subject, html, text };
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
    note: "Your first application or pitch draft is free. No card needed. Programs shown are examples and aren’t affiliated with us.",
  });
}

export type CodePurpose = "sign-in" | "email-verification" | "forget-password";
export function codeEmail(code: string, expires: Date, purpose: CodePurpose) {
  const label = { "sign-in": "sign-in", "email-verification": "verification", "forget-password": "password reset" }[purpose];
  return compose({
    subject: `Your ${SITE.name} ${label} code`, title: `Your ${label} code`,
    intro: `Enter this code in ${SITE.name} by ${expires.toISOString().slice(11, 16)} UTC. It works once.`,
    code, note: "Keep this code private. If you didn’t request it, you can ignore this email.",
  });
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

export function paymentEmail(credits: number | null, totalCents: number) {
  const lifetime = credits === null;
  return compose({
    subject: lifetime ? `Your ${SITE.name} Lifetime access is active` : `${credits} credits added to ${SITE.name}`,
    title: lifetime ? "Lifetime access is active" : `${credits} credits added`,
    intro: lifetime ? "Your payment went through. You can now prepare unlimited applications and investor pitches for life."
      : "Your payment went through. Use one credit for each new program you apply to. Revising a draft is free.",
    rows: [["Plan", lifetime ? "Lifetime" : `${credits} credits`], ["Amount paid", `$${(totalCents / 100).toFixed(2)} USD`]],
    action: { label: "Open my dashboard", path: "/dashboard" },
    note: "This was a one-time payment. There’s no automatic renewal.",
  });
}
