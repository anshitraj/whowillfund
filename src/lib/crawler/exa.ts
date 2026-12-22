import Exa from "exa-js";

/** What this run has cost so far, as reported by Exa. */
export const exaSpend = { usd: 0 };

type SearchOptions = { numResults: number; startPublishedDate?: string; contents: { text: { maxCharacters: number } } };

const count = <T>(res: T) => {
  exaSpend.usd += (res as { costDollars?: { total?: number } }).costDollars?.total ?? 0;
  return res;
};

/** Exa client whose searches and page reads are added to `exaSpend`. Null when no key is set. */
export function getExa() {
  if (!process.env.EXA_API_KEY) return null;
  const exa = new Exa(process.env.EXA_API_KEY);
  return {
    search: async (query: string, options: SearchOptions) => count(await exa.search(query, options)),
    read: async (url: string) => count(await exa.getContents([url], { text: { maxCharacters: 14_000 }, maxAgeHours: 72 })),
  };
}
