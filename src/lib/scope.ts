import { programsIn } from "./countries";
import { topicBySlug } from "./topics";
import type { ProgramCard } from "./types";

/** The part of the index a list page covers. Empty means all of it. */
export type Scope = { country?: string; topic?: string };

export function inScope(cards: ProgramCard[], { country, topic }: Scope): ProgramCard[] {
  if (country) return programsIn(cards, country);
  if (topic) return cards.filter((c) => topicBySlug(topic)?.match(c));
  return cards;
}
