import { evaluateFootprint, SOCI_SECTORS, SHARED_INFRASTRUCTURE } from "./_lib/cascade-data.js";
import { input, send } from "./_lib/io.js";
import { current } from "./_lib/current.js";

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
  const states =
    body.states ||
    (url.searchParams.get("states") ? url.searchParams.get("states").split(",") : ["NSW", "VIC"]);
  const sociSectors =
    body.sociSectors ||
    (url.searchParams.get("sectors")
      ? url.searchParams.get("sectors").split(",")
      : ["food-grocery", "transport"]);
  const dependencies =
    body.dependencies ||
    (url.searchParams.get("deps") ? url.searchParams.get("deps").split(",") : ["distribution", "post"]);
  const orgName = (
    (typeof body.orgName === "string" && body.orgName) ||
    url.searchParams.get("org") ||
    "Australian Enterprise Profile"
  ).slice(0, 80);

  const evaluation = evaluateFootprint(
    { states, sociSectors, dependencies, orgName },
    (await current()).incidents,
  );
  res.statusCode = 200;
  res.setHeader("content-type", "application/json; charset=utf-8");
  res.setHeader("cache-control", "no-store");
  res.end(
    JSON.stringify({
      ok: true,
      catalog: {
        states: ["NSW", "VIC", "QLD", "WA", "SA", "TAS", "ACT", "NT"],
        sociSectors: SOCI_SECTORS,
        sharedDependencies: SHARED_INFRASTRUCTURE.map((d) => ({
          id: d.id,
          name: d.name,
          category: d.category,
        })),
      },
      evaluation,
    }),
  );
}
