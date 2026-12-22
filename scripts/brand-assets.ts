/** Regenerates every logo file from one drawing: npx tsx scripts/brand-assets.ts */
import { writeFileSync } from "node:fs";
import sharp from "sharp";
import { GITHUB_PATH, LOGO, NAME } from "../src/lib/brand";

const mark = LOGO.folds.map(({ d, color }) =>
  `<path d="${d}" stroke="${color}" stroke-width="${LOGO.stroke}" stroke-linecap="round" fill="none"/>`).join("");
const svg = (inner: string, box: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}">${inner}</svg>\n`;
/** The logo centred on a square. `scale` is how much of the width it fills. */
const square = (scale: number, background = "") => {
  const size = LOGO.width / scale;
  return svg((background && `<rect width="100%" height="100%" fill="${background}"/>`) +
    `<g transform="translate(${(size - LOGO.width) / 2} ${(size - LOGO.height) / 2})">${mark}</g>`, `0 0 ${size} ${size}`);
};
/** The full name, with clear space around it. */
const name = (ink: string, pad: number, background = "") => {
  const [x, y, width, height] = NAME.fullBox;
  const box = [x - pad, y - pad, width + 2 * pad, height + 2 * pad];
  return svg(
    (background && `<rect x="${box[0]}" y="${box[1]}" width="${box[2]}" height="${box[3]}" fill="${background}"/>`) +
    NAME.shapes.map(({ d, color = ink, stroke, filled, opacity }) =>
      `<path d="${d}" fill="${filled ? color : "none"}"` +
      (stroke ? ` stroke="${color}" stroke-width="${stroke}" stroke-linecap="round" stroke-linejoin="round"` : "") +
      `${opacity ? ` stroke-opacity="${opacity}"` : ""}/>`).join(""), box.join(" "));
};
const png = (source: string, width: number, file: string) =>
  sharp(Buffer.from(source), { density: 600 }).resize({ width }).png({ palette: true }).toFile(file);

async function main() {
  // Bare folds stay readable on light and dark browser tabs.
  writeFileSync("src/app/icon.svg", square(1));
  writeFileSync("public/brand/logo-mark.svg", svg(mark, `0 0 ${LOGO.width} ${LOGO.height}`));
  writeFileSync("public/brand/logo-full.svg", name(LOGO.ink, 0));
  writeFileSync("public/brand/logo-full-white.svg", name("#fff", 0));
  await Promise.all([
    // iOS and most app directories round the corners themselves.
    png(square(0.62, LOGO.ink), 180, "src/app/apple-icon.png"),
    png(square(0.62, LOGO.ink), 1024, "public/brand/logo-square.png"),
    png(square(0.62, "#fff"), 1024, "public/brand/logo-square-light.png"),
    // The white backing keeps the letters readable when an email app switches to dark mode.
    png(name(LOGO.ink, 6, "#fff"), 600, "public/brand/email-logo.png"),
    png(name(LOGO.ink, 14, "#fff"), 1600, "public/brand/logo-full.png"),
    png(svg(`<path fill="#60646a" d="${GITHUB_PATH}"/>`, "0 0 24 24"), 48, "public/brand/email-github.png"),
  ]);
}
main();
