import { z } from "zod";
import type { welcomeEmail } from "./templates";

export const mailConfigured = () => !!(process.env.RESEND_API_KEY?.trim() && process.env.EMAIL_FROM?.trim());

export async function sendEmail(to: string, message: ReturnType<typeof welcomeEmail>, key: string) {
  if (!mailConfigured() || !z.email().safeParse(to).success) throw new Error("Email not configured or invalid recipient");
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
      "Idempotency-Key": key,
    },
    body: JSON.stringify({ from: process.env.EMAIL_FROM, to: [to], ...message }),
    redirect: "error", cache: "no-store", signal: AbortSignal.timeout(3500),
  });
  // Never log the provider response or message. Both may contain sign-in details.
  if (!response.ok || !(await response.json())?.id) throw new Error("Email delivery failed");
}
