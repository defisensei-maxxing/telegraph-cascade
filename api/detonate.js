import { simulateDetonation, DETONATE_TARGETS } from "./_lib/cascade-data.js";

export default async function handler(req, res) {
  const url = new URL(req.url, "https://telegraph-cascade.vercel.app");
  let body = {};
  if (req.method === "POST") {
    try {
      const chunks = [];
      for await (const ch of req) chunks.push(ch);
      body = JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}");
    } catch {
      body = {};
    }
  }
  const targetId = String(body.targetId || url.searchParams.get("targetId") || "sim-aws-syd").slice(0, 40);
  const durationHours = Number(body.durationHours || url.searchParams.get("durationHours") || 168);
  const customOrg = String(body.customOrg || url.searchParams.get("customOrg") || "").trim().slice(0, 80);

  const result = simulateDetonation(targetId, durationHours, customOrg);
  res.statusCode = 200;
  res.setHeader("content-type", "application/json; charset=utf-8");
  res.setHeader("cache-control", "no-store");
  res.end(JSON.stringify({ ok: true, availableTargets: DETONATE_TARGETS.map((t) => ({ id: t.id, name: t.name, hub: t.hub })), result }));
}
