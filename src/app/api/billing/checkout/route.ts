import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { checkoutReady, createCheckoutSession, createPortalSession } from "@/lib/billing";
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
    const next = portal || !pack ? "/dashboard" : `/pricing#plan-${pack.id}`;
    return NextResponse.redirect(`${origin}/login?next=${encodeURIComponent(next)}`, 303);
  }
  try {
    if (portal && process.env.DODO_PAYMENTS_API_KEY) {
      const url = await createPortalSession(email);
      return NextResponse.redirect(url ?? `${origin}/dashboard`, 303);
    }
    const sql = getSql();
    if (!pack || !checkoutReady(pack) || !sql)
      return NextResponse.redirect(`${origin}/pricing?billing=unconfigured`, 303);
    // Fails here, before anyone pays, if the purchase tables are missing.
    const account = email.trim().toLowerCase();
    const [owned] = await sql`select
      exists(select 1 from lifetime_purchases where user_email=${account} and not refunded) as lifetime,
      exists(select 1 from subscriptions where user_email=${account} and not refunded
        and status in ('active','past_due','on_hold','paused') and paid_until > now() - interval '30 days') as monthly`;
    if (owned.lifetime || (pack.recurring && owned.monthly)) return NextResponse.redirect(`${origin}/dashboard`, 303);
    const checkout = await createCheckoutSession(
      account, session.user?.name, origin, pack, analyticsId(form?.get("analytics_id")),
      req.headers.get("x-vercel-ip-country") ?? undefined,
    );
    if (pack.id === "lifetime") {
      await sql`insert into lifetime_checkouts (session_id, user_email, product_id, usd_cents)
        values (${checkout.id}, ${account}, ${checkout.productId}, ${pack.cents})`;
    }
    return NextResponse.redirect(checkout.url, 303);
  } catch {
    return NextResponse.redirect(`${origin}/pricing?billing=error`, 303);
  }
}
