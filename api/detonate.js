import { simulateDetonation, DETONATE_TARGETS } from "./_lib/cascade-data.js";
import { input, send } from "./_lib/io.js";

export default async function handler(req, res) {
  const url = new URL(req.url, "https://telegraph-cascade.vercel.app");
  let body = {};
  if (req.method === "POST") {
    try {
      body = await input(req);
    } catch {
      return send(res, { ok: false, error: "Invalid request" }, 400);
    }
  }
  if (
    ["targetId", "customOrg", "durationHours"].some(
      (k) => body[k] != null && !["string", "number"].includes(typeof body[k]),
    )
  )
    return send(res, { ok: false, error: "Invalid input" }, 400);
  const targetId = String(body.targetId || url.searchParams.get("targetId") || "sim-aws-syd").slice(0, 40);
  const durationHours = Number(body.durationHours || url.searchParams.get("durationHours") || 168);
  const customOrg = String(body.customOrg || url.searchParams.get("customOrg") || "")
    .trim()
    .slice(0, 80);

  if (!DETONATE_TARGETS.some((t) => t.id === targetId) || ![24, 168, 720].includes(durationHours))
    return send(res, { ok: false, error: "Unknown scenario" }, 400);
  const result = simulateDetonation(targetId, durationHours, customOrg);
  res.statusCode = 200;
  res.setHeader("content-type", "application/json; charset=utf-8");
  res.setHeader("cache-control", "no-store");
  res.end(
    JSON.stringify({
      ok: true,
      availableTargets: DETONATE_TARGETS.map((t) => ({ id: t.id, name: t.name, hub: t.hub })),
      result,
    }),
  );
}
