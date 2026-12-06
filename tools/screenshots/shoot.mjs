// Captures the README screenshots from the dev server (npm run dev) with headless Chromium.
// Usage: node shoot.mjs [outDir] [only]
import { chromium } from "playwright-core";
import { existsSync, readdirSync } from "node:fs";
import os from "node:os";
import path from "node:path";

const BASE = process.env.SHOTS_URL ?? "http://localhost:5199";
const OUT = path.resolve(process.argv[2] ?? "../../assets");
const ONLY = process.argv[3] ?? null;

function findChromium() {
  if (process.env.CHROMIUM) return process.env.CHROMIUM;
  const root = path.join(os.homedir(), ".cache", "ms-playwright");
  const dirs = existsSync(root) ? readdirSync(root).filter((d) => /^chromium-\d+$/.test(d)).sort().reverse() : [];
  for (const d of dirs) {
    for (const sub of ["chrome-linux64/chrome", "chrome-linux/chrome", "chrome-mac/Chromium.app/Contents/MacOS/Chromium"]) {
      const p = path.join(root, d, sub);
      if (existsSync(p)) return p;
    }
  }
  throw new Error("No Chromium found: set CHROMIUM to a Chrome/Chromium binary");
}

const SHOTS = [
  { file: "screenshot-chat.png", url: "/?view=chat&spec=dashboard", width: 820 },
  { file: "screenshot-claims.png", url: "/?view=chat&spec=claims", width: 820 },
  { file: "screenshot-planning.png", url: "/?view=chat&spec=planning", width: 820 },
  { file: "screenshot-plan.png", url: "/?view=chat&spec=plan", width: 820 },
  { file: "screenshot-dark.png", url: "/?view=chat&spec=dashboard&theme=dark", width: 820 },
  { file: "screenshot-gallery.png", url: "/?view=gallery", width: 1280, height: 640, viewportOnly: true, clicks: [/^Data \(\d+\)$/, "Chart"] },
  { file: "screenshot-playground.png", url: "/?view=gallery", width: 1280, height: 560, viewportOnly: true, clicks: [/^playground$/i] },
];

const browser = await chromium.launch({ executablePath: findChromium() });
const errors = [];
for (const shot of SHOTS) {
  if (ONLY && !shot.file.includes(ONLY)) continue;
  const page = await browser.newPage({ viewport: { width: shot.width, height: shot.height ?? 900 }, deviceScaleFactor: 2 });
  page.on("pageerror", (e) => errors.push(`${shot.file}: ${e.message}`));
  page.on("console", (m) => m.type() === "error" && errors.push(`${shot.file}: ${m.text()}`));
  await page.goto(BASE + shot.url, { waitUntil: "networkidle" });
  for (const target of shot.clicks ?? []) {
    // Click the innermost element whose text matches, by position: react-native-web Pressables listen to pointer events.
    const box = await page.evaluate((t) => {
      const re = t.re ? new RegExp(t.re, t.flags) : null;
      const all = [...document.querySelectorAll("body *")].filter((el) => {
        const text = (el.textContent ?? "").trim();
        return re ? re.test(text) : text === t.text;
      });
      const inner = all.filter((el) => !all.some((o) => o !== el && el.contains(o)));
      const r = inner[0]?.getBoundingClientRect();
      return r ? { x: r.x + r.width / 2, y: r.y + r.height / 2 } : null;
    }, target instanceof RegExp ? { re: target.source, flags: target.flags } : { text: target });
    if (!box) throw new Error(`${shot.file}: nothing to click for ${target}`);
    await page.mouse.click(box.x, box.y);
    await page.waitForTimeout(500);
  }
  await page.waitForTimeout(800);
  const out = path.join(OUT, shot.file);
  if (shot.viewportOnly) await page.screenshot({ path: out });
  else await page.locator("#root > *").first().screenshot({ path: out });
  console.log("wrote", out);
  await page.close();
}
await browser.close();
if (errors.length) {
  console.error(errors.join("\n"));
  process.exitCode = 1;
}
