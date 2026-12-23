#!/usr/bin/env node
// Full headless Chrome E2E layout, CSP, menu keyboard/Escape, theme persistence and multi-viewport check.
import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { chromium } from "playwright";

import incidentsHandler from "../api/incidents.js";
import investigateHandler from "../api/investigate.js";
import detonateHandler from "../api/detonate.js";
import footprintHandler from "../api/footprint.js";
import marketHandler from "../api/market.js";
import mcpHandler from "../api/mcp.js";
import webhooksHandler from "../api/webhooks.js";
import signalsHandler from "../api/signals.js";
import liveFeedHandler from "../api/live-feed.js";

const PUBLIC_DIR = path.join(process.cwd(), "public");
const CSP =
  "default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self' https://devnode.telegraphprotocol.com; img-src 'self' data:; font-src 'self' data:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'; object-src 'none'";

const API_MAP = {
  "/api/signals": signalsHandler,
  "/api/live-feed": liveFeedHandler,
  "/api/incidents": incidentsHandler,
  "/api/investigate": investigateHandler,
  "/api/detonate": detonateHandler,
  "/api/footprint": footprintHandler,
  "/api/market": marketHandler,
  "/api/mcp": mcpHandler,
  "/api/webhooks": webhooksHandler,
};

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
  ".webp": "image/webp",
};

function startServer() {
  return new Promise((resolve) => {
    const srv = http.createServer(async (req, res) => {
      res.setHeader("Content-Security-Policy", CSP);
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.setHeader("X-Frame-Options", "DENY");
      res.setHeader("Cache-Control", "max-age=0, must-revalidate");

      const u = new URL(req.url, "http://127.0.0.1");
      if (API_MAP[u.pathname]) {
        await API_MAP[u.pathname](req, res);
        return;
      }

      let rel = u.pathname;
      if (
        ["/", "/live", "/detonate", "/replay", "/money", "/footprint", "/calibration", "/developers"].includes(
          rel,
        )
      ) {
        rel = "/index.html";
      }
      const fp = path.join(PUBLIC_DIR, rel);
      if (!fp.startsWith(PUBLIC_DIR) || !fs.existsSync(fp) || fs.statSync(fp).isDirectory()) {
        res.statusCode = 404;
        res.end("Not found");
        return;
      }
      res.statusCode = 200;
      res.setHeader("Content-Type", MIME[path.extname(fp)] || "application/octet-stream");
      res.end(fs.readFileSync(fp));
    });
    srv.listen(process.argv.includes("--serve") ? 4972 : 0, "127.0.0.1", () => resolve(srv));
  });
}

async function main() {
  const srv = await startServer();
  const port = srv.address().port;
  const base = process.env.CASCADE_BASE || `http://127.0.0.1:${port}`;
  if (process.argv.includes("--serve")) return console.log(base);
  const browser = await chromium.launch({
    executablePath: fs.existsSync("/usr/bin/google-chrome") ? "/usr/bin/google-chrome" : undefined,
    headless: true,
  });

  try {
    const viewports = [
      [360, 640],
      [768, 1024],
      [1280, 800],
      [1920, 1080],
    ];
    const routes = ["/live", "/detonate", "/replay", "/money", "/footprint", "/calibration", "/developers"];

    for (const theme of ["light", "dark"]) {
      for (const [w, h] of viewports) {
        const ctx = await browser.newContext({ viewport: { width: w, height: h }, colorScheme: theme });
        const page = await ctx.newPage();
        const errors = [];
        page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
        page.on("console", (msg) => {
          if (msg.type() === "error") errors.push(`console.error: ${msg.text()}`);
        });

        for (const rt of routes) {
          const resp = await page.goto(`${base}${rt}`, { waitUntil: "domcontentloaded" });
          assert.equal(resp.headers()["content-security-policy"], CSP, "CSP header must match exactly");
          await page.waitForSelector("h1");
          assert.notEqual(await page.locator("h1").innerText(), "Desk unavailable");
          if (rt === "/detonate") await page.waitForSelector(".map-stage");
          if (rt === "/footprint") await page.waitForSelector(".statline");
          await page.evaluate(() => document.fonts.ready);
          if (w === 1280 && !process.env.CASCADE_BASE) {
            await page.evaluate(fs.readFileSync("node_modules/axe-core/axe.min.js", "utf8"));
            const issues = await page.evaluate(async () => {
              await Promise.all(
                document
                  .getAnimations()
                  .filter((a) => a.effect.getTiming().iterations !== Infinity)
                  .map((a) => a.finished.catch(() => {})),
              );
              return (await window.axe.run()).violations.map((v) => [v.id, v.nodes.map((n) => n.target)]);
            });
            assert.deepEqual(issues, [], rt + " " + JSON.stringify(issues));
          }
          const dims = await page.evaluate(() => {
            const offenders = [];
            for (const el of document.querySelectorAll("*")) {
              const r = el.getBoundingClientRect();
              if (r.right > window.innerWidth + 0.5) {
                offenders.push(`${el.tagName}.${el.className}=${Math.round(r.right)}`);
              }
            }
            return {
              sw: document.documentElement.scrollWidth,
              iw: window.innerWidth,
              themeAttr: document.documentElement.getAttribute("data-theme"),
              offenders: offenders.slice(0, 8),
            };
          });
          assert.ok(
            dims.sw <= dims.iw,
            `Horizontal overflow on ${rt} at ${w}x${h} (${theme}): scrollWidth=${dims.sw} > innerWidth=${dims.iw} offenders=${dims.offenders.join(",")}`,
          );
          assert.equal(dims.themeAttr, theme, `Expected initial theme ${theme} with zero FOUC`);
        }

        // Test keyboard menu ArrowDown + Escape quiet-flag + theme toggle on desktop width
        if (w === 1280 && theme === "dark") {
          await page.goto(`${base}/live`, { waitUntil: "domcontentloaded" });
          await page.locator(".branch").nth(1).click();
          assert.match(await page.locator("dialog").innerText(), /1,500/);
          await page.keyboard.press("Escape");
          const facts = await page.locator(".summary").innerText();
          await page.getByText("Worst case", { exact: true }).click();
          assert.match(await page.locator(".outlook").innerText(), /30 days/);
          assert.equal(await page.locator(".summary").innerText(), facts);
          await page.getByRole("button", { name: "Zoom in" }).click();
          assert.ok(await page.locator(".map-stage").evaluate((e) => e.classList.contains("zoomed")));
          await page.getByRole("button", { name: "Reset map" }).click();
          await page.getByRole("button", { name: "Pause map animation" }).click();
          assert.equal(
            await page
              .locator(".packet")
              .first()
              .evaluate((e) => getComputedStyle(e).animationPlayState),
            "paused",
          );
          await page.locator(".search input").fill("no case matches this");
          assert.equal(await page.locator(".case").count(), 0);
          await page.locator(".search input").fill("Australia Post");
          assert.equal(await page.locator(".case").count(), 1);
          await page.locator(".case").first().click();
          assert.match(await page.locator(".summary").innerText(), /continued/);
          await page.getByRole("button", { name: "Evidence" }).click();
          assert.equal(await page.locator(".inspector .sources a").count(), 3);
          await page.getByRole("button", { name: "Overview" }).click();
          await page.locator("#pulse-bar").click();
          assert.match(await page.locator("dialog").innerText(), /Autonomous Signal Pulse/);
          await page.keyboard.press("Escape");
          await page.goto(`${base}/replay`, { waitUntil: "domcontentloaded" });
          assert.doesNotMatch(await page.locator("main").innerText(), /1,500|restart|increasing/);
          await page.getByRole("button", { name: "Next", exact: true }).click();
          assert.match(await page.locator("main").innerText(), /Online orders suspended/);
          const scrub = page.locator("input[type=range]");
          assert.equal(await page.locator(".observed").count(), 0);
          await scrub.fill("7");
          assert.equal(await page.locator(".observed").count(), 6);
          await scrub.fill("5");
          assert.equal(await page.locator(".observed").count(), 5);
          assert.equal(await page.locator(".observed[data-code=ACT]").count(), 0);
          assert.doesNotMatch(await page.locator("main").innerText(), /Stock gaps in six regions/);
          await page.emulateMedia({ reducedMotion: "reduce" });
          await page.goto(`${base}/live`, { waitUntil: "domcontentloaded" });
          assert.equal(
            await page.locator(".map-stage").evaluate((e) => e.getAnimations({ subtree: true }).length),
            0,
          );
          assert.equal(await page.locator(".route-line").count(), 5);
          const firstTrigger = page.locator(".nav-trigger").first();
          await firstTrigger.focus();
          await page.keyboard.press("ArrowDown");
          const expandedAfterArrow = await firstTrigger.getAttribute("aria-expanded");
          assert.equal(expandedAfterArrow, "true", "ArrowDown must open category submenu");

          await page.keyboard.press("Escape");
          const expandedAfterEsc = await firstTrigger.getAttribute("aria-expanded");
          assert.equal(expandedAfterEsc, "false", "Escape must close submenu without focusin re-opening it");

          // Toggle theme and confirm persistence across reload
          await page.click("#theme-toggle");
          const toggled = await page.evaluate(() => document.documentElement.getAttribute("data-theme"));
          assert.equal(toggled, "light");
          await page.reload({ waitUntil: "domcontentloaded" });
          const persisted = await page.evaluate(() => document.documentElement.getAttribute("data-theme"));
          assert.equal(persisted, "light", "Theme selection must persist across reload");
        }
        if (w === 360 && theme === "light") {
          await page.evaluate(() =>
            localStorage.setItem(
              "cascade-footprint",
              '{"orgName":"<test>","states":123,"dependencies":[null]}',
            ),
          );
          await page.goto(`${base}/footprint`, { waitUntil: "domcontentloaded" });
          assert.equal(await page.locator("input[type=text]").inputValue(), "<test>");
          assert.equal(await page.locator("input:checked").count(), 0);
          await page.goto(`${base}/live`, { waitUntil: "domcontentloaded" });
          await page.locator(".chooser").click();
          await page.locator(".case").nth(3).click();
          assert.equal(await page.locator(".case-head h2").innerText(), "Yotpo");
          await page.locator("#mobile-nav-btn").click();
          await page.locator(".nav-trigger").first().click();
          await page.getByRole("menuitem", { name: "Detonate" }).click();
          await page.getByRole("button", { name: "30 days" }).click();
          await page.waitForSelector(".statline");
          await page.waitForFunction(() =>
            document.querySelector(".statline")?.textContent.includes("30 days"),
          );
        }

        assert.deepEqual(
          errors,
          [],
          `Zero console/CSP errors required at ${w}x${h} (${theme}), got: ${errors.join("; ")}`,
        );
        await ctx.close();
      }
    }
    console.log(
      "Headless Chrome E2E (4 viewports x 2 themes x 7 routes, strict CSP, zero overflow, menu keyboard & theme persistence): ALL PASSED",
    );
  } finally {
    await browser.close();
    srv.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
