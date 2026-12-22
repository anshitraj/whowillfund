import { auth } from "@/auth";
import { checkoutReady } from "@/lib/billing";
import { PACKS } from "@/lib/credit-packs";
import { getApplicationAccess } from "@/lib/application-access";
import { contactsFor, contactTier } from "@/lib/program-contacts";
import { getProgram } from "@/lib/programs";
import { rateLimit } from "@/lib/rate-limit";

function reply(body: object, status = 200) {
  const availablePacks = PACKS.filter(checkoutReady).map((pack) => pack.id);
  return Response.json({ ...body, availablePacks }, { status, headers: { "Cache-Control": "private, no-store" } });
}

export async function GET(_request: Request, { params }: RouteContext<"/api/programs/[slug]/contacts">) {
  const email = (await auth())?.user?.email;
  if (!email) return reply({ error: "Sign in to view contacts." }, 401);
  if (!rateLimit("contacts:" + email.toLowerCase(), 50).ok) return reply({ error: "Try again in a minute." }, 429);
  const { slug } = await params;
  const access = await getApplicationAccess(email);
  if (!access.available) return reply({ error: "Couldn’t check your plan. Try again shortly." }, 503);
  const tier = contactTier(access);
  if (tier === "free") return reply({ tier }, 403);
  const program = await getProgram(slug);
  if (!program) return reply({ error: "Program unavailable." }, 404);
  return reply(contactsFor(program, tier));
}
