const name = process.env.NEXT_PUBLIC_SITE_NAME?.trim() || "Who Will Fund";
export const SITE = {
  name,
  tagline: "Every grant, fellowship and VC fund — matched to your startup.",
  description:
    `Paste your startup's domain. ${name} suggests grants, fellowships, accelerators and VC funds based on your stage and sector. Search for free.`,
  // Production falls back to the real domain so a missing setting cannot publish localhost links.
  url: process.env.NEXT_PUBLIC_SITE_URL ||
    (process.env.NEXT_PUBLIC_VERCEL_ENV === "production" ? "https://whowillfund.me" : "http://localhost:3000"),
  x: "https://x.com",
  supportEmail: "team@whowillfund.me",
  // Legacy subscribers retain their monthly allowance.
  proMonthlyApplications: 40,
};
