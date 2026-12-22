import { getSql } from "./db";

/** Where a link leads (a page number or a web address), then its left, top, width and height in % of the page. */
export type PageLink = [target: number | string, left: number, top: number, width: number, height: number];
export interface PlaybookPage {
  page: number;
  links: PageLink[];
  /** The page's words, for screen readers. */
  text: string;
}

export const PLAYBOOK = {
  title: "Getting In",
  subtitle: "How founders got into Y Combinator, a16z speedrun and other top programs.",
  pages: 25,
  cover: "/brand/playbook-cover.webp",
  chapters: [
    ["The honest truth: there is no easy way in", 3],
    ["What every top program actually screens for", 5],
    ["Y Combinator, question by question", 6],
    ["Real accepted applications, word for word", 8],
    ["The YC interview: 10 minutes, no slides", 10],
    ["a16z speedrun", 12],
    ["The other top-tier programs compared", 14],
    ["The founder video and the demo", 16],
    ["Watch founders pitch: curated videos", 18],
    ["Rejected? How reapplicants get in", 20],
    ["Founders outside the US (India focus)", 21],
    ["Fintech, crypto and regulated startups", 22],
    ["Fill-in-the-blank templates", 23],
    ["The 30-day plan and pre-submit checklist", 24],
    ["Sources and how this was compiled", 25],
  ] as [title: string, page: number][],
};

export async function playbookPages(): Promise<PlaybookPage[]> {
  const sql = getSql();
  if (!sql) return [];
  return (await sql`select page, links, content as text from playbook_pages order by page`) as PlaybookPage[];
}

// The pages rarely change, so each server keeps the ones it has read for an hour.
const images = new Map<number, { image: Buffer<ArrayBuffer>; until: number }>();

export async function playbookImage(page: number) {
  const saved = images.get(page);
  if (saved && saved.until > Date.now()) return saved.image;
  const sql = getSql();
  if (!sql) return null;
  const [row] = await sql`select encode(image, 'base64') as image from playbook_pages where page = ${page}`;
  if (!row) return null;
  const image = Buffer.from(row.image, "base64");
  images.set(page, { image, until: Date.now() + 3_600_000 });
  return image;
}
