import { getProgramCards } from "@/lib/programs";

/** Every program card, loaded once by the search and results pages. Prerendered and served from the CDN. */
export async function GET() {
  return Response.json(await getProgramCards());
}
