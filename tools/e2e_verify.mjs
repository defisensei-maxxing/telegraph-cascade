#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Headless Chrome: every route at phone, tablet, laptop and desktop sizes in both themes under the production CSP,
// with accessibility checks and the core journeys (select, scenario, replay, layout, search, detonate, footprint).
import assert from "node:assert/strict";
import fs from "node:fs";
import { chromium } from "playwright";
import { start, HEADERS } from "./serve.mjs";

const srv = await start(0);
const base = process.env.CASCADE_BASE || `http://127.0.0.1:${srv.address().port}`;
const browser = await chromium.launch({ executablePath: fs.existsSync("/usr/bin/google-chrome") ? "/usr/bin/google-chrome" : undefined });
const routes = ["/live", "/detonate", "/replay", "/money", "/footprint", "/calibration", "/developers"];
const viewports = [
  [360, 640, true],
  [834, 1112, true],
  [1280, 800, false],
  [1920, 1080, false],
];
const axe = fs.readFileSync("node_modules/axe-core/axe.min.js", "utf8");
const nodes = (page) => page.locator(".stage .node").count();
const settle = (page) => page.waitForFunction(() => document.querySelectorAll(".stage .node").length > 3, null, { timeout: 20000 });

try {
  for (const theme of ["dark", "light"]) {
    for (const [w, h, mobile] of viewports) {
      const ctx = await browser.newContext({ viewport: { width: w, height: h }, colorScheme: theme, isMobile: mobile, hasTouch: mobile });
      const page = await ctx.newPage();
      const errors = [];
      page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
      page.on("console", (m) => m.type() === "error" && !/net::ERR|Failed to load resource/.test(m.text()) && errors.push(`console: ${m.text()}`));
      for (const rt of routes) {
        const resp = await page.goto(base + rt, { waitUntil: "domcontentloaded" });
        if (!process.env.CASCADE_BASE) assert.equal(resp.headers()["content-security-policy"], HEADERS["Content-Security-Policy"]);
        await page.waitForSelector(".panel.right h1, .panel.right h2", { timeout: 25000, state: "attached" });
        if (!["/calibration", "/developers"].includes(rt)) await settle(page);
        const dims = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: innerWidth, theme: document.documentElement.dataset.theme }));
        assert.ok(dims.sw <= dims.iw, `horizontal overflow on ${rt} at ${w}x${h}`);
        assert.equal(dims.theme, theme, "theme applied before first paint");
        if (w === 1280 && !process.env.CASCADE_BASE) {
          await page.evaluate(axe);
          const issues = await page.evaluate(async () =>
            (await window.axe.run(document)).violations.map((v) => [v.id, v.nodes.slice(0, 3).map((n) => n.target.join(" "))]),
          );
          assert.deepEqual(issues, [], `${rt} ${theme}: ${JSON.stringify(issues)}`);
        }
      }

      if (w === 1280 && theme === "dark") {
        await page.goto(`${base}/live?id=au-woolworths-dc`, { waitUntil: "domcontentloaded" });
        await settle(page);
        const all = await nodes(page);
        assert.ok(all >= 15, `cascade has ${all} nodes`);
        // Select a node: the inspector shows its evidence chain and the map keeps it on screen.
        await page.locator('.node[data-id="org:inghams"]').click();
        await page.waitForSelector(".insp-head h1");
        assert.equal(await page.locator(".insp-head h1").innerText(), "Inghams");
        assert.match(await page.locator(".inspector").innerText(), /how it connects to the origin/i);
        assert.ok(await page.locator('.node[data-id="org:inghams"].selected').count());
        assert.match(page.url(), /node=org%3Ainghams|node=org:inghams/);
        await page.keyboard.press("Escape");
        await page.waitForSelector(".brief .stats");
        // Scenarios change which unconfirmed consequences count, never the confirmed facts.
        const facts = await page.locator(".summary").innerText();
        await page.getByRole("button", { name: "Best case" }).click();
        const best = await page.locator(".stage .node.dim").count();
        await page.getByRole("button", { name: "Worst case" }).click();
        const worst = await page.locator(".stage .node.dim").count();
        assert.ok(best > worst, `best case dims more (${best}) than worst (${worst})`);
        assert.equal(await page.locator(".summary").innerText(), facts);
        // Layout morph and back.
        await page.getByRole("button", { name: "Rings", exact: true }).click();
        await page.waitForFunction(() => document.querySelector(".stage").dataset.layout === "rings");
        await page.getByRole("button", { name: "Map", exact: true }).click();
        await page.waitForFunction(() => document.querySelector(".stage").dataset.layout === "geo");
        // Search palette.
        await page.keyboard.press("Control+k");
        await page.locator("#palette input").fill("Coles");
        await page.keyboard.press("Enter");
        await page.waitForSelector(".insp-head h1");
        assert.equal(await page.locator(".insp-head h1").innerText(), "Coles");
        await page.keyboard.press("Escape");
        // Timeline: an early date shows fewer nodes and switches to Replay.
        await page.locator("#timeline input[type=range]").fill("3");
        await page.waitForFunction(() => location.pathname === "/replay");
        await page.waitForTimeout(600);
        assert.ok((await nodes(page)) < all, "replay hides later consequences");
        assert.doesNotMatch(await page.locator(".panel.right").innerText(), /\$180M|Inghams reported/);
        // Detonate: a longer, worse disruption reaches more organisations.
        await page.goto(`${base}/detonate`, { waitUntil: "domcontentloaded" });
        await page.waitForSelector(".brief.sim");
        await page.locator(".panel.left select").selectOption("org:telstra");
        await page.getByRole("button", { name: "24 hours" }).click();
        await page.getByRole("button", { name: "Best" }).click();
        await page.waitForFunction(() => /24 hours · Best case/.test(document.querySelector(".brief.sim .eyebrow")?.textContent || ""), null, { timeout: 30000 });
        const short = Number(await page.locator(".brief.sim .stat .value").first().innerText());
        await page.getByRole("button", { name: "30 days" }).click();
        await page.getByRole("button", { name: "Worst" }).click();
        await page.waitForFunction(() => /30 days · Worst case/.test(document.querySelector(".brief.sim .eyebrow")?.textContent || ""), null, { timeout: 30000 });
        const long = Number(await page.locator(".brief.sim .stat .value").first().innerText());
        assert.ok(long > short, `30 days worst (${long}) exposes more than 24 hours best (${short})`);
        assert.ok(await page.locator(".sim-banner:not([hidden])").count());
        // Footprint: a named supplier traces a route through a cascade.
        await page.goto(`${base}/footprint`, { waitUntil: "domcontentloaded" });
        await page.locator('input[aria-label="Suppliers and providers"]').fill("Inghams");
        await page.locator('input[aria-label="Suppliers and providers"]').dispatchEvent("change");
        await page.getByRole("button", { name: "Find my exposure" }).click();
        await page.waitForSelector(".route", { timeout: 45000 });
        assert.match(await page.locator(".panel.right").innerText(), /Inghams, which you named as a supplier/);
        assert.doesNotMatch(await page.locator(".panel.right").innerText(), /What your contract gives you/);
        // Contract terms are sent once and never written to storage.
        await page.locator('textarea[aria-label="Supplier contract terms"]').fill("Credit of 5% of the monthly fee per 24 hours.");
        await page.locator('textarea[aria-label="Supplier contract terms"]').dispatchEvent("change");
        await page.getByRole("button", { name: "Find my exposure" }).click();
        await page.getByText("What your contract gives you").waitFor({ timeout: 45000 });
        assert.ok(!(await page.evaluate(() => JSON.stringify(localStorage))).includes("5% of the monthly fee"), "contract terms stay out of storage");
        // Reduced motion: no running animations on the stage.
        await page.emulateMedia({ reducedMotion: "reduce" });
        await page.goto(`${base}/live`, { waitUntil: "domcontentloaded" });
        await settle(page);
        await page.waitForTimeout(300);
        const running = await page.evaluate(() => document.querySelector(".stage").getAnimations({ subtree: true }).filter((a) => a.playState === "running" && a.effect?.getTiming().iterations === Infinity).length);
        assert.equal(running, 0, "no looping motion with reduced motion");
        // Theme persists.
        await page.click("#theme-toggle");
        await page.reload({ waitUntil: "domcontentloaded" });
        assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), "light");
      }
      if (w === 360 && theme === "light") {
        await page.goto(`${base}/live`, { waitUntil: "domcontentloaded" });
        await settle(page);
        // The sheet sits below the map; tabs switch between incidents and the brief.
        const sheet = await page.locator("#sheet").boundingBox();
        assert.ok(sheet.y > h * 0.5, "the map keeps most of the screen");
        await page.getByRole("tab", { name: "Incidents" }).click();
        await page.locator(".case", { hasText: "Yotpo" }).click();
        await page.waitForFunction(() => /Yotpo/.test(document.querySelector(".panel.right h1")?.textContent || ""), null, { timeout: 20000 });
        await page.locator(".sheet-grip").click();
        await page.waitForTimeout(700);
        assert.ok((await page.locator("#sheet").boundingBox()).height > sheet.height, "tapping the grip opens the sheet");
      }
      assert.deepEqual(errors, [], `${w}x${h} ${theme}: ${errors.join("; ")}`);
      await ctx.close();
    }
  }
  console.log("Headless Chrome E2E (4 viewports x 2 themes x 7 routes, CSP, axe, journeys, reduced motion): ALL PASSED");
} finally {
  await browser.close();
  srv.close();
}
