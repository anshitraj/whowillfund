import { auth } from "@/auth";

/** What the header needs to know about the visitor. Asked for by the browser so that pages can stay static. */
export async function GET() {
  const session = await auth().catch(() => null);
  const user = session && {
    initial: (session.user.name ?? session.user.email).charAt(0).toUpperCase(),
    image: session.user.image,
    method: session.method,
  };
  return Response.json({ user }, { headers: { "Cache-Control": "private, no-store" } });
}
