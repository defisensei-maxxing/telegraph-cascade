// SPDX-License-Identifier: Apache-2.0
import fs from "node:fs";
import path from "node:path";
import { current } from "./_lib/current.js";
import {
  SOCI_SECTORS,
  AU_HUBS,
  SHARED_INFRASTRUCTURE,
  HISTORICAL_BENCHMARKS,
  DETONATE_TARGETS,
  CALIBRATION_LEDGER,
  computeBrierMetrics,
  replay,
} from "./_lib/cascade-data.js";

function readMcpEvidence() {
  try {
    const p = path.join(process.cwd(), "public", "data", "cascade-mcp-receipts.json");
    return JSON.parse(fs.readFileSync(p, "utf8"));
  } catch {
    return { total_escrow_calls: 0, asx_quotes: [], mcp_investigations: [] };
  }
}

export default async function handler(req, res) {
  const url = new URL(req.url, "https://telegraph-cascade.vercel.app");
  const incidentId = url.searchParams.get("id");
  const scenario = url.searchParams.get("scenario") || "baseline";
  const replayStepParam = url.searchParams.get("replay_step");
  const mcp = readMcpEvidence();
  const live = await current();

  if (incidentId) {
    if (!/^[a-z0-9-]{3,40}$/.test(incidentId)) {
      res.statusCode = 400;
      res.setHeader("content-type", "application/json; charset=utf-8");
      res.end(JSON.stringify({ ok: false, error: "Invalid incident id format." }));
      return;
    }
    const inc = live.incidents.find((x) => x.id === incidentId);
    if (!inc) {
      res.statusCode = 404;
      res.setHeader("content-type", "application/json; charset=utf-8");
      res.end(JSON.stringify({ ok: false, error: "Incident not found." }));
      return;
    }
    const snapshot = replayStepParam === null ? null : replay(inc, replayStepParam);
    const selected = ["best", "worst"].includes(scenario) ? scenario : "baseline";
    res.statusCode = 200;
    res.setHeader("content-type", "application/json; charset=utf-8");
    res.setHeader("cache-control", "max-age=0, must-revalidate");
    res.end(
      JSON.stringify({
        ok: true,
        scenario: snapshot ? null : selected,
        activeScenarioProjection: snapshot ? null : inc.scenarios[selected],
        replayCutoffApplied: snapshot?.asOf ?? null,
        incident: snapshot || inc,
        mcpReceipts: snapshot ? [] : (mcp.mcp_investigations || []).filter((r) => r.incident_id === inc.id),
      }),
    );
    return;
  }

  res.statusCode = 200;
  res.setHeader("content-type", "application/json; charset=utf-8");
  res.setHeader("cache-control", "max-age=0, must-revalidate");
  res.end(
    JSON.stringify({
      ok: true,
      platform: "Telegraph Cascade",
      region: "syd1",
      generatedAt: new Date().toISOString(),
      sociSectors: SOCI_SECTORS,
      hubs: AU_HUBS,
      ...live,
      sharedInfrastructure: SHARED_INFRASTRUCTURE,
      historicalBenchmarks: HISTORICAL_BENCHMARKS,
      detonateTargets: DETONATE_TARGETS,
      calibration: live.calibration || {
        metrics: computeBrierMetrics(CALIBRATION_LEDGER),
        ledger: CALIBRATION_LEDGER,
      },
      mcpEvidence: mcp,
    }),
  );
}
