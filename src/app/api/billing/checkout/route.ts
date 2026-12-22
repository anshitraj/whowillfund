import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { billingConfigured, checkoutReady, createCheckoutSession, createPortalSession } from "@/lib/billing";
import { findPack } from "@/lib/credit-packs";
import { getSql } from "@/lib/db";
import { analyticsId } from "@/lib/posthog";

export async function POST(req: Request) {
  const origin = new URL(req.url).origin;
  const session = await auth();
  const email = session?.user?.email;
  const form = await req.formData().catch(() => null);
  const portal = form?.get("portal") === "1";
  const pack = findPack(form?.get("pack"));
  if (!portal && !pack) return NextResponse.json({ error: "Choose a plan." }, { status: 400 });
  if (!email) {
    const next = portal ? "/dashboard" : "/pricing";
    return NextResponse.redirect(`${origin}/login?next=${encodeURIComponent(next)}`, 303);
  }
  try {
    if (portal && billingConfigured()) {
      const url = await createPortalSession(email);
      return NextResponse.redirect(url ?? `${origin}/dashboard`, 303);
    }
    const sql = getSql();
    if (!pack || !checkoutReady(pack) || !sql)
      return NextResponse.redirect(`${origin}/pricing?billing=unconfigured`, 303);
    const [membership] = await sql`select 1 from lifetime_purchases where user_email=${email.trim().toLowerCase()} and not refunded limit 1`;
    if (membership) return NextResponse.redirect(`${origin}/dashboard`, 303);
    if (pack.credits !== null) await sql`select payment_id from credit_purchases limit 0`;
    const url = await createCheckoutSession(email, session.user?.name, origin, pack, analyticsId(form?.get("analytics_id")));
    return NextResponse.redirect(url, 303);
  } catch {
    return NextResponse.redirect(`${origin}/pricing?billing=error`, 303);
  }
}
