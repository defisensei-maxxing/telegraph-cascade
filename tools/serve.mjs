#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Local server with the production headers: serves public/ and mounts every api/*.js handler by name.
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { pathToFileURL } from "node:url";

const ROOT = process.cwd();
const PUBLIC = path.join(ROOT, "public");
const vercel = JSON.parse(fs.readFileSync(path.join(ROOT, "vercel.json"), "utf8"));
export const HEADERS = Object.fromEntries(vercel.headers[0].headers.map((h) => [h.key, h.value]));
const PAGES = new Set(vercel.rewrites.filter((r) => r.destination === "/index.html").map((r) => r.source));
const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
  ".webp": "image/webp",
  ".png": "image/png",
};
const handlers = {};
for (const f of fs.readdirSync(path.join(ROOT, "api")).filter((f) => f.endsWith(".js")))
  handlers["/api/" + f.replace(/\.js$/, "")] = (await import(pathToFileURL(path.join(ROOT, "api", f)))).default;

export function start(port = 0) {
  return new Promise((resolve) => {
    const srv = http.createServer(async (req, res) => {
      for (const [k, v] of Object.entries(HEADERS)) res.setHeader(k, v);
      const u = new URL(req.url, "http://127.0.0.1");
      if (handlers[u.pathname]) {
        try {
          await handlers[u.pathname](req, res);
        } catch (e) {
          res.statusCode = 500;
          res.end(JSON.stringify({ ok: false, error: String(e.message) }));
        }
        return;
      }
      const rel = PAGES.has(u.pathname) ? "/index.html" : u.pathname;
      const fp = path.join(PUBLIC, decodeURIComponent(rel));
      if (!fp.startsWith(PUBLIC) || !fs.existsSync(fp) || fs.statSync(fp).isDirectory()) {
        res.statusCode = 404;
        return res.end("Not found");
      }
      res.setHeader("content-type", MIME[path.extname(fp)] || "application/octet-stream");
      res.setHeader("cache-control", "no-cache");
      res.end(fs.readFileSync(fp));
    });
    srv.listen(port, "127.0.0.1", () => resolve(srv));
  });
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const srv = await start(Number(process.env.PORT || 4972));
  console.log(`Telegraph Cascade on http://127.0.0.1:${srv.address().port}`);
}
