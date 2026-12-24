// SPDX-License-Identifier: Apache-2.0
// GET /api/cascade                       index: tracked incidents, discovered candidates, versions
// GET /api/cascade?id=ID[&as_of=DATE]    one cascade; as_of returns only what was published by that date
// GET /api/cascade?id=ID&history=1       versions with what changed between them
// GET /api/cascade?id=ID&trace=NODE      the chain of evidence from the origin to a node
// GET /api/cascade?id=ID&live=1          run the investigation now and stream every question, call and finding (SSE)
import { investigate, seedFor, incidentById } from "./_lib/cascade.js";
import { latest, history, save, version, candidates, summarise } from "./_lib/store.js";
import { seedFromCandidate } from "./_lib/discover.js";
import { projectAsOf, pathTo } from "../public/core.js";
import { INCIDENTS } from "./_lib/records.js";
import { send } from "./_lib/io.js";
import { MINERS, GAPS } from "./_lib/capabilities.js";
import { transport } from "./_lib/telegraph.js";

export const config = { maxDuration: 90 };
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const ID = /^[a-z0-9-]{3,60}$/;

export async function index() {
  const rows = await Promise.all(
    INCIDENTS.map(async (i) => {
      const g = await latest(i.id);
      return {
        id: i.id,
        organisation: i.organisation,
        title: i.title,
        status: i.status,
        severity: i.severity,
        reportedAt: i.reportedAt,
        updatedAt: i.updatedAt,
        version: g?.version || null,
        generatedAt: g?.generatedAt || null,
        storage: g?.storage || null,
        stats: g?.stats || null,
      };
    }),
  );
  const discovered = await candidates();
  // Discovered incidents that have been investigated open like tracked ones.
  for (const c of discovered.filter((x) => x.status === "investigated")) {
    const g = await latest(c.id);
    if (!g) continue;
    rows.push({
      id: c.id,
      organisation: c.organisation,
      title: c.title,
      status: "Discovered",
      severity: null,
      reportedAt: c.start,
      updatedAt: c.start,
      discovered: true,
      summary: `${c.organisation} (ASX: ${c.asx}) told the ASX on ${c.start}: "${c.title}". Found by the monitor from coverage: "${c.lead?.title || "headline"}".`,
      version: g.version,
      generatedAt: g.generatedAt,
      storage: g.storage,
      stats: g.stats,
    });
  }
  return {
    ok: true,
    transport: transport(),
    incidents: rows,
    discovered,
    capabilities: Object.values(MINERS).map(({ direct, ...m }) => m),
    gaps: GAPS,
  };
}

export async function getCascade(id, { asOf = null, at = null } = {}) {
  const g = at ? await version(id, at) : await latest(id);
  if (!g) return null;
  return asOf ? projectAsOf(g, asOf) : g;
}

export default async function handler(req, res) {
  const url = new URL(req.url, "https://cascade.local");
  const id = url.searchParams.get("id");
  try {
    if (!id) return send(res, await index());
    if (!ID.test(id)) return send(res, { ok: false, error: "Invalid incident id" }, 400);
    if (url.searchParams.has("live")) return stream(req, res, id);
    if (url.searchParams.has("history")) return send(res, { ok: true, id, history: await history(id) });
    const asOf = url.searchParams.get("as_of");
    if (asOf && !DATE.test(asOf)) return send(res, { ok: false, error: "as_of must be YYYY-MM-DD" }, 400);
    const at = url.searchParams.get("version");
    const g = await getCascade(id, { asOf, at });
    if (!g) return send(res, { ok: false, error: "No cascade for this incident yet" }, 404);
    const trace = url.searchParams.get("trace");
    if (trace) {
      const chain = pathTo(g, trace);
      return send(res, { ok: true, id, node: g.nodes.find((n) => n.id === trace) || null, chain });
    }
    res.setHeader("cache-control", "public, max-age=0, s-maxage=60, stale-while-revalidate=300");
    return send(res, { ok: true, ...g }, 200, { cache: true });
  } catch (e) {
    return send(res, { ok: false, error: "Cascade unavailable" }, 500);
  }
}

// Server-sent events: the map grows as answers arrive. Limits keep one run inside the function's time.
async function stream(req, res, id) {
  const inc = incidentById(id);
  const cand = inc ? null : (await candidates()).find((c) => c.id === id);
  if (!inc && !cand) return send(res, { ok: false, error: "Unknown incident" }, 404);
  res.statusCode = 200;
  res.setHeader("content-type", "text/event-stream; charset=utf-8");
  res.setHeader("cache-control", "no-store");
  res.setHeader("x-accel-buffering", "no");
  const write = (type, data) => {
    try {
      res.write(`event: ${type}\ndata: ${JSON.stringify(data)}\n\n`);
    } catch {}
  };
  let closed = false;
  req.on?.("close", () => (closed = true));
  write("hello", { id, transport: transport(), at: new Date().toISOString() });
  const seed = inc ? seedFor(inc) : seedFromCandidate(cand);
  const graph = await investigate(seed, {
    limits: { budgetMs: 60_000, maxCalls: 90 },
    onEvent: (e) => !closed && write(e.type, e),
  });
  let saved = null;
  try {
    saved = await save(graph);
  } catch {}
  write("result", { graph, change: saved?.change || null, previous: saved?.previous || null, transport: summarise(graph.calls) });
  res.end();
}
