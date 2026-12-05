// Renders the "1b Chef's-hat monogram" icon from the design into PNGs for the PWA.
// Usage: node scripts/make-icons.mjs   (needs Playwright + Chromium)
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";

const icon = (sizePx, { rounded, maskable }) => {
  // The design draws the icon on a 100em box. Maskable icons need the art inside the
  // central 80% "safe zone", so we shrink the art and let the gradient fill the bleed.
  const em = sizePx / 100;
  const scale = maskable ? 0.78 : 1;
  return `<!doctype html><html><head>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=DM+Serif+Display:ital@0;1&display=block">
<style>html,body{margin:0;background:transparent}</style></head><body>
<div id="icon" style="position:relative;width:100em;height:100em;font-size:${em}px;border-radius:${rounded ? "22.5em" : "0"};overflow:hidden;background:linear-gradient(160deg,#E8306F 0%,#C2185B 100%)">
 <div style="position:absolute;inset:0;transform:scale(${scale});transform-origin:50% 50%">
  <div style="position:absolute;left:31em;top:11em;width:18em;height:18em;border-radius:50%;background:#FFFFFF"></div>
  <div style="position:absolute;left:41em;top:6em;width:18em;height:18em;border-radius:50%;background:#FFFFFF"></div>
  <div style="position:absolute;left:51em;top:11em;width:18em;height:18em;border-radius:50%;background:#FFFFFF"></div>
  <div style="position:absolute;left:35em;top:20em;width:30em;height:10em;border-radius:2em;background:#FFFFFF"></div>
  <div style="position:absolute;left:0;right:0;top:24%;display:flex;justify-content:center"><span style="font-family:'DM Serif Display',Georgia,serif;font-style:italic;font-weight:400;font-size:64em;line-height:1;color:#FFFFFF">S</span></div>
  <div style="position:absolute;left:24em;top:77em;width:52em;height:11em;border-bottom:4em solid #FFB627;border-radius:50%"></div>
 </div>
</div></body></html>`;
};

const out = [
  ["public/icons/icon-192.png", 192, { rounded: false, maskable: false }],
  ["public/icons/icon-512.png", 512, { rounded: false, maskable: false }],
  ["public/icons/maskable-512.png", 512, { rounded: false, maskable: true }],
  ["public/icons/apple-touch-icon.png", 180, { rounded: false, maskable: false }],
  ["public/icons/favicon-64.png", 64, { rounded: true, maskable: false }],
];

mkdirSync("public/icons", { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({ deviceScaleFactor: 1 });
for (const [file, size, opts] of out) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(icon(size, opts), { waitUntil: "networkidle" });
  await page.evaluate(() => document.fonts.ready);
  await page.locator("#icon").screenshot({ path: file, omitBackground: true });
  console.log("wrote", file);
}
await browser.close();
