#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
import fs from "node:fs";
import path from "node:path";
import {
  SOCI_SECTORS,
  AU_HUBS,
  SHARED_INFRASTRUCTURE,
  HISTORICAL_BENCHMARKS,
  INCIDENTS,
  DETONATE_TARGETS,
  CALIBRATION_LEDGER,
  computeBrierMetrics,
} from "../api/_lib/cascade-data.js";

const root = process.cwd();
const mcpPath = path.join(root, "public", "data", "cascade-mcp-receipts.json");
const mcp = fs.existsSync(mcpPath)
  ? JSON.parse(fs.readFileSync(mcpPath, "utf8"))
  : { total_escrow_calls: 0, asx_quotes: [], mcp_investigations: [] };

const seed = {
  bakedAt: mcp.generated_at,
  sociSectors: SOCI_SECTORS,
  hubs: AU_HUBS,
  incidents: INCIDENTS,
  sharedInfrastructure: SHARED_INFRASTRUCTURE,
  historicalBenchmarks: HISTORICAL_BENCHMARKS,
  detonateTargets: DETONATE_TARGETS,
  calibration: {
    metrics: computeBrierMetrics(CALIBRATION_LEDGER),
    ledger: CALIBRATION_LEDGER,
  },
  mcpEvidence: mcp,
};

const outPath = path.join(root, "public", "data", "cascade-seed.js");
fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, `window.CASCADE_SEED = ${JSON.stringify(seed)};\n`, "utf8");
console.log("Baked window.CASCADE_SEED ->", outPath, "bytes=", fs.statSync(outPath).size);
