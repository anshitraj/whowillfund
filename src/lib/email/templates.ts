import { SITE } from "../site";

type Email = {
  subject: string;
  title: string;
  intro: string;
  note: string;
  action?: { label: string; path: string };
  code?: string;
  rows?: [string, string][];
};

const escape = (value: string) => value.replace(/[&<>"']/g, (c) =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

// Inline styles and presentation tables keep the layout legible in email clients without web fonts or images.
function compose({ subject, title, intro, note, action, code, rows }: Email) {
  const url = (path: string) => new URL(path, SITE.url).href;
  const href = action && url(action.path);
  const support = url("/contact");
  const name = escape(SITE.name);
  const text = [
    SITE.name, title, intro, code, rows?.map(([label, value]) => label + "  " + value).join("\n"),
    action && action.label + "  " + href, note, "Help  " + support,
  ].filter(Boolean).join("\n\n");
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escape(subject)}</title></head>
<body style="margin:0;background:#f7f7f5;color:#171715;font:16px/1.55 Arial,Helvetica,sans-serif">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${escape(intro)}</div>
<table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr><td align="center" style="padding:32px 12px">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:530px;background:#ffffff;border:1px solid #e6e6e1;border-radius:8px;text-align:left">
<tr><td style="padding:32px 6% 0">
<table role="presentation" cellspacing="0" cellpadding="0"><tr>
<td width="33" aria-hidden="true" style="padding-top:2px">${[25,18,11].map((width) => `<div style="width:${width}px;height:6px;line-height:6px;font-size:1px;background:#ed4b18;margin-bottom:3px;border-radius:1px">&nbsp;</div>`).join("")}</td>
<td style="font:700 21px Arial,Helvetica,sans-serif;letter-spacing:-1px">${name}</td></tr></table>
<h1 style="margin:34px 0 12px;font-size:27px;letter-spacing:-0.95px;line-height:1.2">${escape(title)}</h1>
<p style="margin:0;color:#41454a;line-height:1.55">${escape(intro)}</p>
${code ? `<div dir="ltr" style="margin-top:24px;padding:19px 0;background:#f6f6f3;border:1px solid #e9e9e4;border-radius:6px;text-align:center;font:bold 32px/1.2 'Courier New',monospace;letter-spacing:6px;user-select:all">${escape(code)}</div>` : ""}
${rows ? `<table width="100%" cellspacing="0" cellpadding="0" style="margin-top:20px;font-size:14px">${rows.map(([key, value]) =>
 `<tr><th align="left" scope="row" style="font-weight:400;color:#646762;padding:10px 0;border-top:1px solid #e6e6e1">${escape(key)}</th>
<td align="right" style="padding:10px 0 10px 12px;font-weight:600;border-top:1px solid #e6e6e1">${escape(value)}</td></tr>`).join("")}</table>` : ""}
${action && href ? `<table role="presentation" cellspacing="0" cellpadding="0" style="margin-top:24px"><tr><td bgcolor="#171715" style="border-radius:5px">
<a href="${escape(href)}" style="display:inline-block;padding:13px 20px;font:600 15px/20px Arial,Helvetica,sans-serif;color:white;text-decoration:none">${escape(action.label)} &nbsp;→</a>
</td></tr></table>` : ""}
<p style="margin:20px 0 30px;font-size:14px;line-height:1.5;color:#60646a">${escape(note)}</p>
<div style="border-top:1px solid #e6e6e1;padding:18px 0 24px;font-size:13px;color:#60646a">${name} &nbsp;·&nbsp; <a style="color:#444844" href="${escape(support)}">Contact support</a></div>
</td></tr></table></td></tr></table></body></html>`;
  return { subject, html, text };
}

export function welcomeEmail() {
  return compose({
    subject: `Welcome to ${SITE.name}`,
    title: `Welcome to ${SITE.name}`,
    intro: "Enter your website or describe your startup. We’ll find grants, accelerators, fellowships and investors that fit.",
    action: { label: "Find my matches", path: "/" },
    note: "Your first pitch or application draft is free. You decide what to send.",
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
    intro: `You can now prepare up to ${SITE.proMonthlyApplications} applications and pitches each month.`,
    action: { label: "Open my dashboard", path: "/dashboard" },
    note: "You can manage your subscription from your dashboard.",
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
