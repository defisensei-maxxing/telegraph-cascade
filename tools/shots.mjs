#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Screenshots of each route at phone, tablet and desktop sizes. Usage: node tools/shots.mjs [base] [outDir]
import fs from "node:fs";
import { chromium } from "playwright";

const base = process.argv[2] || "http://127.0.0.1:4972";
const out = process.argv[3] || "shots";
fs.mkdirSync(out, { recursive: true });
const sizes = { phone: [390, 844, true], tablet: [834, 1112, true], desktop: [1440, 900, false], wide: [1920, 1080, false] };
const only = process.env.SIZES ? process.env.SIZES.split(",") : Object.keys(sizes);
const routes = (process.env.ROUTES || "live").split(",");
const browser = await chromium.launch();
const errors = [];
for (const name of only) {
  const [w, h, mobile] = sizes[name];
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, isMobile: mobile, hasTouch: mobile, colorScheme: process.env.THEME || "dark" });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push(`${name}: ${e.message}`));
  page.on("console", (m) => m.type() === "error" && errors.push(`${name}: ${m.text()}`));
  for (const r of routes) {
    await page.goto(`${base}/${r}${process.env.QS || ""}`, { waitUntil: "networkidle" });
    await page.waitForTimeout(Number(process.env.WAIT || 2600));
    if (process.env.CLICK) {
      await page.locator(process.env.CLICK).first().click();
      await page.waitForTimeout(1400);
    }
    await page.screenshot({ path: `${out}/${r}-${name}.png` });
  }
  await ctx.close();
}
await browser.close();
console.log(errors.length ? errors.join("\n") : "no page errors");
