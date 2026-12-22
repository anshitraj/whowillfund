/**
 * The logo: a banknote folded into a W. Folds are listed back to front, and `step` is the order
 * you would fold them in. Every fold is a straight line with round ends.
 */
export const LOGO = {
  width: 38.6,
  height: 33,
  stroke: 8.6,
  folds: [
    { step: 1, d: "M11.8 28.7 19.3 4.3", color: "#b32f08" },
    { step: 3, d: "M26.8 28.7 34.3 4.3", color: "#ff8f5e" },
    { step: 0, d: "M4.3 4.3 11.8 28.7", color: "#ed4b18" },
    { step: 2, d: "M19.3 4.3 26.8 28.7", color: "#ed4b18" },
  ],
  ink: "#151514",
};

type Shape = {
  d: string;
  /** Left out when the shape takes the ink colour of whatever it sits on. */
  color?: string;
  /** Line width. Filled shapes use a thin line of the same colour to round their corners. */
  stroke?: number;
  filled?: boolean;
  opacity?: number;
  /** How the loading screen brings the shape in. */
  part: "fold" | "letters" | "trail" | "plane";
  step?: number;
};

/** The logo's folds in their place in the name. In ink, the two back folds are lighter instead. */
const foldsAt = (x: number, inInk: boolean): Shape[] =>
  LOGO.folds.map(({ step, d, color }, i) => {
    const [x1, y1, x2, y2] = d.slice(1).split(" ").map(Number);
    const point = (px: number, py: number) => `${+(px + x).toFixed(2)} ${+(py + 8).toFixed(2)}`;
    return {
      part: "fold", step, stroke: LOGO.stroke, d: `M${point(x1, y1)} ${point(x2, y2)}`,
      ...(inInk ? { opacity: [0.7, 0.45][i] } : { color }),
    };
  });

/**
 * The full name, back to front: the logo is the first letter, the same fold in ink starts "will",
 * and the F's top stroke is the flight path of the paper plane the note becomes.
 * Never set the logo beside the full name.
 */
export const NAME = {
  /** Left, top, width and height of the letters. The plane flies 10 above it. */
  box: [0, 5, 272.9, 36],
  /** The same with the plane inside. */
  fullBox: [0, -5, 272.9, 46],
  shapes: [
    ...foldsAt(0, false),
    ...foldsAt(99.5, true),
    { part: "letters", stroke: 6, d: "M45 8v30m0-10.5a7.5 7.5 0 0 1 15 0V38M68.5 29a9 9 0 1 0 18 0 9 9 0 1 0-18 0M144.5 20v18M153 8v30M161.5 8v30M204.9 20v10.5a7.5 7.5 0 0 0 15 0V20M228.4 38V27.5a7.5 7.5 0 0 1 15 0V38M269.9 8v21a9 9 0 1 1-18 0 9 9 0 1 1 18 0" },
    { part: "letters", stroke: 7.4, d: "M144.5 10.2h0" },
    { part: "letters", stroke: 8.6, color: "#b32f08", d: "M178.8 25h12.2" },
    { part: "trail", filled: true, color: "#ed4b18", d: "M174.5 26V22C174.5 11.5 181.5 7.5 190.5 8.3C198.5 9 205.5 10.5 212.5 6.5L213.3 7.8C206.5 15 198.5 16.8 190.5 16.4C185 16.2 183.1 18.5 183.1 23V26Z" },
    { part: "letters", stroke: 8.6, color: "#ed4b18", d: "M178.8 23v13.7" },
    { part: "plane", filled: true, stroke: 1.44, color: "#ff8f5e", d: "M230.5 -4L210.5 2.4L218.1 6Z" },
    { part: "plane", filled: true, stroke: 1.44, color: "#b32f08", d: "M230.5 -4L218.1 6L218.9 12.8Z" },
    { part: "plane", filled: true, stroke: 1.44, color: "#ed4b18", d: "M230.5 -4L221.3 6.8L226.5 10.8Z" },
  ] as Shape[],
};

export const AUTHOR = { name: "Anshit Raj", github: "https://github.com/anshitraj" };

/** GitHub's mark on a 24 by 24 grid. */
export const GITHUB_PATH =
  "M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12";
