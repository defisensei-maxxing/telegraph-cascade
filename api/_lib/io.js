// SPDX-License-Identifier: Apache-2.0
export async function bounded(stream, limit = 32768) {
  let total = 0;
  const chunks = [];
  for await (const buf of stream) {
    const chunk = typeof buf === "string" ? Buffer.from(buf) : buf;
    total += chunk.byteLength;
    if (total > limit) throw Error("Size limit exceeded");
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString("utf8");
}
export async function input(req) {
  const v = JSON.parse((await bounded(req)) || "{}");
  if (!v || typeof v !== "object" || Array.isArray(v)) throw Error("Invalid request");
  return v;
}
export function send(res, body, status = 200, { cache = false } = {}) {
  res.statusCode = status;
  res.setHeader("content-type", "application/json; charset=utf-8");
  if (!cache) res.setHeader("cache-control", "no-store");
  res.end(JSON.stringify(body));
}
export async function read(url, opts = {}, limit = 1800000) {
  const r = await fetch(url, { redirect: "error", signal: AbortSignal.timeout(10000), ...opts });
  if (!r.ok) throw Error(`HTTP ${r.status}`);
  return bounded(r.body, limit);
}
export async function readJSON(url, opts) {
  return JSON.parse(await read(url, opts, 180000));
}
