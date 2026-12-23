#!/usr/bin/env node
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { Readable } from "node:stream";

import incidentsHandler from "../api/incidents.js";
import investigateHandler from "../api/investigate.js";
import detonateHandler from "../api/detonate.js";
import footprintHandler from "../api/footprint.js";
import marketHandler from "../api/market.js";
import mcpHandler from "../api/mcp.js";
import webhooksHandler from "../api/webhooks.js";
import { computeBrierMetrics } from "../api/_lib/cascade-data.js";

async function callHandler(handler, { method = "GET", url = "/", body = null } = {}) {
  const chunks = body ? [Buffer.from(typeof body === "string" ? body : JSON.stringify(body))] : [];
  const req = Object.assign(Readable.from(chunks), { method, url, headers: {} });
  let statusCode = 200;
  const headers = {};
  let rawOut = "";
  const res = {
    get statusCode() { return statusCode; },
    set statusCode(v) { statusCode = v; },
    setHeader(k, v) { headers[k.toLowerCase()] = v; },
    end(chunk = "") { rawOut += String(chunk); }
  };
  await handler(req, res);
  return { statusCode, headers, json: JSON.parse(rawOut) };
}

async function main() {
  // 1. Brier score excludes unresolved predictions and computes exact mean squared error
  const b = computeBrierMetrics([
    { probability: 0.9, outcome: 1 },
    { probability: 0.2, outcome: 0 },
    { probability: 0.65, outcome: null }
  ]);
  assert.equal(b.resolvedCount, 2);
  assert.equal(b.unresolvedCount, 1);
  assert.equal(b.brierScore, 0.025);

  // 2. /api/incidents full graph + validation + zero-lookahead replay
  const allInc = await callHandler(incidentsHandler, { url: "/api/incidents" });
  assert.equal(allInc.statusCode, 200);
  assert.equal(allInc.json.incidents.length, 6);

  const badId = await callHandler(incidentsHandler, { url: "/api/incidents?id=../../etc/passwd" });
  assert.equal(badId.statusCode, 400);

  const missingId = await callHandler(incidentsHandler, { url: "/api/incidents?id=au-nonexistent-99" });
  assert.equal(missingId.statusCode, 404);

  const replay0 = await callHandler(incidentsHandler, { url: "/api/incidents?id=au-woolworths-dc&replay_step=1" });
  assert.equal(replay0.statusCode, 200);
  assert.equal(replay0.json.incident.replaySteps.length, 2, "Zero-lookahead must exclude steps > 1");

  // 3. /api/detonate isolates simulation flag across 24h, 7d, 30d
  const det24 = await callHandler(detonateHandler, { method: "POST", url: "/api/detonate", body: { targetId: "sim-port-mel", durationHours: 24 } });
  const det7d = await callHandler(detonateHandler, { method: "POST", url: "/api/detonate", body: { targetId: "sim-port-mel", durationHours: 168 } });
  assert.equal(det24.json.result.simulation, true);
  assert.equal(det24.json.result.badge, "demo · simulation");
  assert.ok(det7d.json.result.projectedTotalExposureAudM > det24.json.result.projectedTotalExposureAudM);

  // 4. /api/footprint maps direct vs indirect SOCI Act exposures
  const fp = await callHandler(footprintHandler, {
    method: "POST",
    url: "/api/footprint",
    body: { orgName: "Test Supermarkets", states: ["VIC"], sociSectors: ["food-grocery"], dependencies: ["aws-syd"] }
  });
  assert.equal(fp.statusCode, 200);
  assert.ok(fp.json.evaluation.directCount >= 1);

  // 5. /api/mcp JSON-RPC 2.0 initialize, tools/list and tools/call
  const mcpInit = await callHandler(mcpHandler, { method: "POST", url: "/api/mcp", body: { jsonrpc: "2.0", id: 1, method: "initialize" } });
  assert.equal(mcpInit.json.result.serverInfo.name, "telegraph-cascade-mcp");
  const mcpList = await callHandler(mcpHandler, { method: "POST", url: "/api/mcp", body: { jsonrpc: "2.0", id: 2, method: "tools/list" } });
  assert.equal(mcpList.json.result.tools.length, 6);
  const mcpCall = await callHandler(mcpHandler, {
    method: "POST",
    url: "/api/mcp",
    body: { jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "cascade_list_incidents", arguments: { state: "VIC" } } }
  });
  const parsedTool = JSON.parse(mcpCall.json.result.content[0].text);
  assert.ok(parsedTool.count >= 4);

  // 6. /api/webhooks HMAC-SHA256 cryptographic signature verification
  const wh = await callHandler(webhooksHandler, { method: "POST", url: "/api/webhooks", body: { incidentId: "au-woolworths-dc" } });
  const expectedSig = "sha256=" + crypto.createHmac("sha256", "whsec_cascade_demo_verifier_v1")
    .update(JSON.stringify(wh.json.sampleSignedDelivery.payload))
    .digest("hex");
  assert.equal(wh.json.sampleSignedDelivery.headers["X-Cascade-Signature-256"], expectedSig);

  // 7. /api/market live/baked ASX quote feed
  const mkt = await callHandler(marketHandler, { url: "/api/market" });
  assert.equal(mkt.statusCode, 200);
  assert.equal(mkt.json.quotes.length, 8);

  // 8. /api/investigate live Dual-Miner LIS Consensus + new Australian ASX Equity (#7046)
  const inv = await callHandler(investigateHandler, {
    method: "POST",
    url: "/api/investigate",
    body: {
      incidentId: "au-home-affairs",
      intent: "SERVER_UPTIME_MONITOR_GENERAL",
      question: "Check live server availability, TLS reachability and latency of https://immi.homeaffairs.gov.au."
    }
  });
  assert.equal(inv.statusCode, 200);
  assert.equal(inv.json.ok, true);
  assert.equal(inv.json.consensus.providersQueried, 2);
  assert.ok(inv.json.autonomousFollowUpQuestions.length >= 2);

  const asxInv = await callHandler(investigateHandler, {
    method: "POST",
    url: "/api/investigate",
    body: {
      incidentId: "au-woolworths-dc",
      intent: "STOCK_PRICE_ASX_EQUITY",
      question: "What is the current share price of WOW on the ASX in Australian dollars?"
    }
  });
  assert.equal(asxInv.statusCode, 200);
  assert.equal(asxInv.json.ok, true);
  assert.ok(Number(asxInv.json.answer.price_aud) > 0);

  console.log("API, MCP, Brier, Zero-Lookahead Replay, Webhook HMAC and Live Telegraph Miner tests: ALL PASSED");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
