// Dev tool: captures a screenshot of the running client for visual checks.
// Usage: node scripts/screenshot.mjs [url] [outFile] [hoverX,hoverY] [wheelDeltaY]
// A negative wheelDeltaY zooms in at the hover position.
import { chromium } from "playwright";

const url = process.argv[2] ?? "http://localhost:5173";
const outFile = process.argv[3] ?? "screenshot.png";
const hover = process.argv[4]?.split(",").map(Number);
const wheel = process.argv[5] ? Number(process.argv[5]) : 0;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errors = [];
page.on("pageerror", (err) => errors.push(err.message));
page.on("console", (msg) => msg.type() === "error" && errors.push(msg.text()));

await page.goto(url, { waitUntil: "networkidle" });
await page.waitForTimeout(500);
if (hover) {
  await page.mouse.move(hover[0], hover[1]);
  if (wheel) await page.mouse.wheel(0, wheel);
  await page.waitForTimeout(200);
}
await page.screenshot({ path: outFile });
await browser.close();

console.log(`Saved ${outFile}`);
if (errors.length > 0) {
  console.error(`Page errors:\n${errors.join("\n")}`);
  process.exitCode = 1;
}
