const name = process.env.NEXT_PUBLIC_SITE_NAME?.trim() || "Who Will Fund Me";
export const SITE = {
  name,
  tagline: "Every grant, fellowship and VC fund — matched to your startup.",
  description:
    `Paste your startup's domain. ${name} suggests grants, fellowships, accelerators and VC funds based on your stage and sector. Search for free.`,
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
  x: "https://x.com",
  // Legacy subscribers retain their monthly allowance.
  proMonthlyApplications: 40,
};
