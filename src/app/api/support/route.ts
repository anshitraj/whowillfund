import { z } from "zod";
import { getSql } from "@/lib/db";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { topics } from "@/lib/support";

const schema = z.object({
  email: z.string().trim().max(254).pipe(z.email()),
  topic: z.string().refine((topic) => Object.hasOwn(topics, topic)),
  message: z.string().trim().min(5).max(3000),
});

export async function POST(req: Request) {
  if (!req.headers.get("content-type")?.startsWith("application/json") || Number(req.headers.get("content-length")) > 20000)
    return Response.json({ error: "Invalid request." }, { status: 400 });
  if (!rateLimit(`support:${clientIp(req)}`, 5, 10 * 60_000).ok)
    return Response.json({ error: "Too many requests. Please wait ten minutes and try again." }, { status: 429 });
  const body = schema.safeParse(await req.json().catch(() => null));
  if (!body.success) return Response.json({ error: "Check your email and enter a message of 5–3,000 characters." }, { status: 400 });
  const { email, topic, message } = body.data;
  try {
    const sql = getSql();
    if (!sql) throw new Error();
    const id = crypto.randomUUID();
    await sql`insert into support_requests (id,email,topic,message) values (${id},${email},${topic},${message})`;
    return Response.json({ id }, { status: 201 });
  } catch {
    return Response.json({ error: "Your request was not saved. Keep a copy and try again shortly." }, { status: 503 });
  }
}
