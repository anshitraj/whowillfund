/** Renders the welcome email pictures with an installed Chrome: npx tsx scripts/email-art/render.ts */
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import sharp from "sharp";

const CHROME = process.env.CHROME_PATH ?? "C:/Program Files/Google/Chrome/Application/chrome.exe";
const [width, height] = [520, 270];

async function main() {
  // A throwaway profile, so this never touches the browser you use.
  const dir = mkdtempSync(join(tmpdir(), "email-art-"));
  const shot = join(dir, "shot.png");
  try {
    execFileSync(CHROME, [
      "--headless=new", "--disable-gpu", "--hide-scrollbars", "--no-first-run", `--user-data-dir=${join(dir, "profile")}`,
      "--force-device-scale-factor=2", `--window-size=${width},${height * 3 + 200}`, "--virtual-time-budget=6000",
      `--screenshot=${shot}`, pathToFileURL(resolve("scripts/email-art/scenes.html")).href,
    ], { stdio: "ignore", timeout: 45_000 });
    await Promise.all([1, 2, 3].map((step) => sharp(shot)
      .extract({ left: 0, top: (step - 1) * height * 2, width: width * 2, height: height * 2 })
      .png({ palette: true, quality: 90 }).toFile(`public/brand/email-step-${step}.png`)));
  } finally {
    rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 });
  }
}
main();
