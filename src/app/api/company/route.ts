import { auth } from "@/auth";
import { CompanySchema } from "@/lib/auto-apply";
import { normalizeDomain } from "@/lib/analyze/domain";
import { getSql } from "@/lib/db";
import { rateLimit } from "@/lib/rate-limit";

export async function PUT(request: Request) {
  const email = (await auth())?.user.email.trim().toLowerCase();
  if (!email) return Response.json({ error: "Sign in to save your profile." }, { status: 401 });
  if (!rateLimit(`profile:${email}`, 20).ok)
    return Response.json({ error: "Try again in a minute." }, { status: 429 });
  if (!request.headers.get("content-type")?.startsWith("application/json"))
    return Response.json({ error: "Expected company details." }, { status: 415 });

  const parsed = CompanySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    const field = parsed.error.issues[0].path[0];
    return Response.json({ error: `Check the ${String(field || "company")} field and try again.` }, { status: 400 });
  }
  const company = parsed.data;
  company.name = company.name.trim();
  company.oneLiner = company.oneLiner.trim();
  const domain = normalizeDomain(company.website);
  if (!company.name || !company.founderName || !company.oneLiner || (company.website && !domain))
    return Response.json({ error: "Check your name, company, website and one-line description." }, { status: 400 });
  company.website = domain ? `https://${domain}` : "";
  try {
    const sql = getSql();
    if (!sql) throw new Error();
    await sql`insert into companies (user_email, profile) values (${email}, ${JSON.stringify(company)}::jsonb)
      on conflict (user_email) do update set profile=excluded.profile, updated_at=now()`;
    return Response.json({ company }, { headers: { "Cache-Control": "private, no-store" } });
  } catch {
    return Response.json({ error: "Your changes weren’t saved. Please retry." }, { status: 503 });
  }
}
