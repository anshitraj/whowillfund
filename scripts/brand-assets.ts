/** Regenerates every logo file from one drawing: npx tsx scripts/brand-assets.ts */
import { writeFileSync } from "node:fs";
import sharp from "sharp";
import { GITHUB_PATH, INK, LOGO, NAME } from "../src/lib/brand";

const paths = (shapes: typeof NAME.shapes, ink: string) => shapes.map(({ d, stroke }) =>
  `<path d="${d}" ${stroke ? `fill="none" stroke="${ink}" stroke-width="${stroke}"` : `fill="${ink}"`}/>`).join("");
const svg = (inner: string, box: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}">${inner}</svg>\n`;
/** The logo centred on a square. `scale` is how much of the square it fills. */
const square = (scale: number, ink: string, background: string) => {
  const size = LOGO.size / scale;
  const edge = (size - LOGO.size) / 2;
  return svg(`<rect width="100%" height="100%" fill="${background}"/>` +
    `<g transform="translate(${edge} ${edge})">${paths(LOGO.shapes, ink)}</g>`, `0 0 ${size} ${size}`);
};
/** The logo and short name, with clear space around them. */
const name = (ink: string, pad: number, background = "") => {
  const box = [-pad, -pad, NAME.width + 2 * pad, NAME.height + 2 * pad];
  return svg(
    (background && `<rect x="${box[0]}" y="${box[1]}" width="${box[2]}" height="${box[3]}" fill="${background}"/>`) +
    paths(NAME.shapes, ink), box.join(" "));
};
const png = (source: string, width: number, file: string) =>
  sharp(Buffer.from(source), { density: 600 }).resize({ width }).png({ palette: true }).toFile(file);

async function main() {
  const box = `0 0 ${LOGO.size} ${LOGO.size}`;
  // The browser tab icon turns white when the browser is dark.
  writeFileSync("src/app/icon.svg", svg(
    `<style>path{fill:${INK}}@media(prefers-color-scheme:dark){path{fill:#fff}}</style><path d="${LOGO.shapes[0].d}"/>`, box));
  writeFileSync("public/brand/logo-mark.svg", svg(paths(LOGO.shapes, INK), box));
  writeFileSync("public/brand/logo-full.svg", name(INK, 0));
  writeFileSync("public/brand/logo-full-white.svg", name("#fff", 0));
  await Promise.all([
    // iOS and most app directories round the corners themselves.
    png(square(0.62, "#fff", INK), 180, "src/app/apple-icon.png"),
    // For X (Twitter) and other profile pictures. It still fits when they crop it to a circle.
    png(square(0.66, "#fff", INK), 1024, "public/brand/logo-square.png"),
    png(square(0.66, INK, "#fff"), 1024, "public/brand/logo-square-light.png"),
    // The white backing keeps the letters readable when an email app switches to dark mode.
    png(name(INK, 6, "#fff"), 600, "public/brand/email-logo.png"),
    png(name(INK, 14, "#fff"), 1600, "public/brand/logo-full.png"),
    png(svg(`<path fill="#60646a" d="${GITHUB_PATH}"/>`, "0 0 24 24"), 48, "public/brand/email-github.png"),
  ]);
}
main();
