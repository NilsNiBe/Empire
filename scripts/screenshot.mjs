// Dev tool: captures a screenshot of the running client for visual checks.
// Usage: node scripts/screenshot.mjs <url> <outFile> [step ...]
// Steps run in order: move:x,y | click:x,y | sclick:x,y (shift) | dclick:x,y | rclick:x,y | wheel:deltaY | key:Name | reload | wait:ms | upload:path (first file input)
// Example: node scripts/screenshot.mjs http://localhost:5173 out.png move:300,250 wheel:-700 click:300,250
import { chromium } from "playwright";

const [url = "http://localhost:5173", outFile = "screenshot.png", ...steps] = process.argv.slice(2);

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errors = [];
page.on("pageerror", (err) => errors.push(err.message));
page.on("console", (msg) => msg.type() === "error" && errors.push(msg.text()));

await page.goto(url, { waitUntil: "networkidle" });
await page.waitForTimeout(500);

for (const step of steps) {
  const [action, arg = ""] = step.split(":");
  const [a, b] = arg.split(",").map(Number);
  if (action === "move") await page.mouse.move(a, b);
  else if (action === "click") await page.mouse.click(a, b);
  else if (action === "rclick") await page.mouse.click(a, b, { button: "right" });
  else if (action === "dclick") await page.mouse.dblclick(a, b);
  else if (action === "sclick") {
    await page.keyboard.down("Shift");
    await page.mouse.click(a, b);
    await page.keyboard.up("Shift");
  }
  else if (action === "wheel") await page.mouse.wheel(0, a);
  else if (action === "key") await page.keyboard.press(arg);
  else if (action === "reload") await page.reload({ waitUntil: "networkidle" });
  else if (action === "wait") await page.waitForTimeout(a);
  else if (action === "upload") await page.setInputFiles("input[type=file]", step.slice("upload:".length));
  else throw new Error(`Unknown step "${step}"`);
  await page.waitForTimeout(150);
}

await page.screenshot({ path: outFile });
await browser.close();

console.log(`Saved ${outFile}`);
if (errors.length > 0) {
  console.error(`Page errors:\n${errors.join("\n")}`);
  process.exitCode = 1;
}
