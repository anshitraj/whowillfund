import { z } from "zod";
import { auth } from "@/auth";
import { getSql } from "@/lib/db";

/** Turns alerts off from an email. Mail apps call this for one-click unsubscribe, so it needs no sign-in. */
export async function POST(request: Request) {
  const url = new URL(request.url);
  const token = z.uuid().safeParse(url.searchParams.get("token"));
  const sql = getSql();
  if (!token.success) return new Response("Invalid link", { status: 400 });
  if (!sql) return new Response("Try again later", { status: 503 });
  await sql`update alert_settings set enabled=false, explicit_opt_in=false where token=${token.data}`;
  return Response.redirect(`${url.origin}/alerts?off=1`, 303);
}

/** Dashboard switch. */
export async function PUT(request: Request) {
  const email = (await auth())?.user.email.trim().toLowerCase();
  if (!email) return Response.json({ error: "Sign in first." }, { status: 401 });
  const body = z.object({ enabled: z.boolean() }).safeParse(await request.json().catch(() => null));
  if (!body.success) return Response.json({ error: "Choose on or off." }, { status: 400 });
  const sql = getSql();
  if (!sql) return Response.json({ error: "Your choice wasn’t saved. Please retry." }, { status: 503 });
  await sql`insert into alert_settings (user_email, enabled, explicit_opt_in)
    values (${email}, ${body.data.enabled}, ${body.data.enabled})
    on conflict (user_email) do update set enabled=excluded.enabled, explicit_opt_in=excluded.explicit_opt_in`;
  return Response.json(body.data);
}
