import { auth } from "@/auth";
import { playbookImage } from "@/lib/playbook";
import { rateLimit } from "@/lib/rate-limit";

const refuse = (error: string, status: number) =>
  Response.json({ error }, { status, headers: { "Cache-Control": "private, no-store" } });

/** One page of the ebook, for the reader only. Opening or saving the address itself is refused. */
export async function GET(req: Request, { params }: RouteContext<"/api/playbook/[page]">) {
  if ((req.headers.get("sec-fetch-dest") ?? "image") !== "image") return refuse("Read the book on its page.", 403);
  const email = (await auth())?.user?.email;
  if (!email) return refuse("Sign in to read the book.", 401);
  if (!rateLimit("playbook:" + email.toLowerCase(), 120).ok) return refuse("Try again in a minute.", 429);
  const { page } = await params;
  const image = /^[1-9]\d{0,2}$/.test(page) ? await playbookImage(Number(page)) : null;
  if (!image) return refuse("Page not found.", 404);
  return new Response(image, {
    headers: {
      "Content-Type": "image/webp",
      "Content-Disposition": "inline",
      "Cache-Control": "private, max-age=3600",
      "Cross-Origin-Resource-Policy": "same-origin",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
