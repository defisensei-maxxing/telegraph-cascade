#!/usr/bin/env node
// Full headless Chrome E2E layout, CSP, menu keyboard/Escape, theme persistence and multi-viewport check.
import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { createRequire } from "node:module";

import incidentsHandler from "../api/incidents.js";
import investigateHandler from "../api/investigate.js";
import detonateHandler from "../api/detonate.js";
import footprintHandler from "../api/footprint.js";
import marketHandler from "../api/market.js";
import mcpHandler from "../api/mcp.js";
import webhooksHandler from "../api/webhooks.js";

const require = createRequire("/home/asuran/Downloads/hackathon-hq/work/finishline/package.json");
const { chromium } = require("playwright");

const PUBLIC_DIR = path.join(process.cwd(), "public");
const CSP = "default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self' https://devnode.telegraphprotocol.com; img-src 'self' data:; font-src 'self' data:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'; object-src 'none'";

const API_MAP = {
  "/api/incidents": incidentsHandler,
  "/api/investigate": investigateHandler,
  "/api/detonate": detonateHandler,
  "/api/footprint": footprintHandler,
  "/api/market": marketHandler,
  "/api/mcp": mcpHandler,
  "/api/webhooks": webhooksHandler
};

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml"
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
      if (["/", "/live", "/detonate", "/replay", "/money", "/footprint", "/calibration", "/developers"].includes(rel)) {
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
    srv.listen(0, "127.0.0.1", () => resolve(srv));
  });
}

async function main() {
  const srv = await startServer();
  const port = srv.address().port;
  const base = `http://127.0.0.1:${port}`;
  const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", headless: true });

  try {
    const viewports = [
      [360, 640],
      [768, 1024],
      [1280, 800],
      [1920, 1080]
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
              offenders: offenders.slice(0, 8)
            };
          });
          assert.ok(dims.sw <= dims.iw, `Horizontal overflow on ${rt} at ${w}x${h} (${theme}): scrollWidth=${dims.sw} > innerWidth=${dims.iw} offenders=${dims.offenders.join(",")}`);
          assert.equal(dims.themeAttr, theme, `Expected initial theme ${theme} with zero FOUC`);
        }

        // Test keyboard menu ArrowDown + Escape quiet-flag + theme toggle on desktop width
        if (w === 1280 && theme === "dark") {
          await page.goto(`${base}/live`, { waitUntil: "domcontentloaded" });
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

        assert.deepEqual(errors, [], `Zero console/CSP errors required at ${w}x${h} (${theme}), got: ${errors.join("; ")}`);
        await ctx.close();
      }
    }
    console.log("Headless Chrome E2E (4 viewports x 2 themes x 7 routes, strict CSP, zero overflow, menu keyboard & theme persistence): ALL PASSED");
  } finally {
    await browser.close();
    srv.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
