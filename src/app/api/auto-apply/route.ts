import { APPLICATION_STATUS } from "@/lib/application-status";
import { getSql } from "@/lib/db";
import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { hasAI } from "@/lib/ai";
import { getApplicationAccess, saveApplication } from "@/lib/application-access";
import { CompanySchema, DraftEditsSchema, draftApplication } from "@/lib/auto-apply";
import { programPhase } from "@/lib/deadline";
import { programKeys } from "@/lib/program-identity";
import { getProgram } from "@/lib/programs";
import { rateLimit } from "@/lib/rate-limit";

function denied(limit: number, needsConsent: boolean) {
  if (needsConsent) {
    return NextResponse.json(
      { error: "This draft costs one credit. Refresh and confirm before continuing." },
      { status: 409 },
    );
  }
  if (limit) {
    return NextResponse.json(
      {
        error: `You’ve used all ${limit} applications for the last 30 days. You can still revise your existing drafts.`,
      },
      { status: 429 },
    );
  }
  return NextResponse.json({ error: "Each free application renews after 30 days. Revise a saved draft or upgrade to start another one today.", upgrade: true }, { status: 402 });
}

export async function POST(req: Request) {
  const session = await auth();
  const email = session?.user?.email;
  if (!email) return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  if (req.headers.get("content-type")?.split(";")[0].trim() !== "application/json") {
    return NextResponse.json({ error: "Expected a JSON request." }, { status: 415 });
  }
  if (!rateLimit(`draft:${email.toLowerCase()}`, 8).ok) {
    return NextResponse.json({ error: "Slow down — try again in a minute." }, { status: 429 });
  }

  const body = await req.json().catch(() => null);
  const slug = typeof body?.slug === "string" ? body.slug : "";
  const parsed = CompanySchema.safeParse(body?.company);
  if (!parsed.success || !parsed.data.name.trim()) {
    return NextResponse.json({ error: "Company details are incomplete." }, { status: 400 });
  }
  const program = slug && (await getProgram(slug));
  if (!program) return NextResponse.json({ error: "Unknown program." }, { status: 404 });

  const access = await getApplicationAccess(email, slug);
  if (!access.existing && programPhase(program, new Date()).phase === "ended") {
    return NextResponse.json({ error: "This round has ended. Choose another program." }, { status: 409 });
  }
  if (!access.available) {
    return NextResponse.json({ error: "Draft storage is temporarily unavailable. Please try again." }, { status: 503 });
  }
  if (!access.allowed) return denied(access.limit, false);
  const spendCredit = access.requiresCredit && body.spendCredit === true;
  if (access.requiresCredit && !spendCredit) return denied(access.limit, true);
  if (!hasAI()) return NextResponse.json({ error: "AI drafting isn't configured on this server." }, { status: 503 });

  try {
    const draft = await draftApplication(program, parsed.data);
    const result = await saveApplication({ email, slug, pro: access.pro, spendCredit, profile: parsed.data, draft });
    if (!result.saved) return denied(access.limit, result.needsConsent);
    return NextResponse.json({ draft, ...result });
  } catch {
    console.error("[auto-apply] Draft generation or storage failed.");
    return NextResponse.json(
      { error: "Couldn’t prepare your draft. You can retry the same program." },
      { status: 500 },
    );
  }
}

// Status is the founder's record of progress. No external action is performed.
export async function PATCH(req: Request) {
  const email = (await auth())?.user?.email?.toLowerCase();
  if (!email) return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  const body = await req.json().catch(() => null);
  if (!body?.slug || typeof body.slug !== "string")
    return NextResponse.json({ error: "Unknown application." }, { status: 400 });
  const edits = DraftEditsSchema.safeParse(body.edits);
  const statusOnly = body.edits === undefined && typeof body.status === "string" && Object.hasOwn(APPLICATION_STATUS, body.status);
  if (!edits.success && !statusOnly)
    return NextResponse.json({ error: "Check your draft or status." }, { status: 400 });
  const sql = getSql();
  if (!sql) return NextResponse.json({ error: "Storage unavailable." }, { status: 503 });
  const target = sql`select id from applications where lower(user_email)=${email}
    and program_slug=any(${programKeys(body.slug)}::text[]) order by updated_at desc, id desc limit 1`;
  const updated = edits.success
    ? await sql`update applications set answers=jsonb_set(answers, '{edits}', ${JSON.stringify(edits.data)}::jsonb),
          updated_at=now() where id=(${target}) returning status`
    : await sql`update applications set status=${body.status},updated_at=now() where id=(${target}) returning status`;
  return updated.length
    ? NextResponse.json(updated[0])
    : NextResponse.json({ error: "Draft not found." }, { status: 404 });
}
