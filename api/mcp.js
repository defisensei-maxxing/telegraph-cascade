// Model Context Protocol (MCP) JSON-RPC 2.0 HTTP endpoint for external autonomous agents.
import {
  INCIDENTS,
  CALIBRATION_LEDGER,
  computeBrierMetrics,
  simulateDetonation,
  evaluateFootprint
} from "./_lib/cascade-data.js";
import { runCascadeInvestigation, MINER_ROUTES } from "./investigate.js";

const TOOLS = [
  {
    name: "cascade_list_incidents",
    description: "List active and historical Australian cyber incidents, affected states, SOCI Act sectors and latest material deltas.",
    inputSchema: {
      type: "object",
      properties: {
        state: { type: "string", description: "Optional Australian state code filter (NSW, VIC, QLD, WA, SA, TAS, ACT, NT)" }
      }
    }
  },
  {
    name: "cascade_get_incident",
    description: "Retrieve multi-order consequence graph, best/baseline/worst scenarios, provenance and Follow-the-Money analysis for one incident.",
    inputSchema: {
      type: "object",
      properties: {
        incidentId: { type: "string" },
        scenario: { type: "string", enum: ["best", "baseline", "worst"] }
      },
      required: ["incidentId"]
    }
  },
  {
    name: "cascade_detonate",
    description: "Simulate a 24h, 168h (7d) or 720h (30d) disruption across Australian critical infrastructure dependencies (tagged demo simulation).",
    inputSchema: {
      type: "object",
      properties: {
        targetId: { type: "string", enum: ["sim-aws-syd", "sim-port-mel", "sim-npp-rail"] },
        durationHours: { type: "number", enum: [24, 168, 720] },
        customOrg: { type: "string" }
      },
      required: ["targetId"]
    }
  },
  {
    name: "cascade_check_footprint",
    description: "Evaluate direct and indirect enterprise or government exposure across Australian states, SOCI Act sectors and shared dependencies.",
    inputSchema: {
      type: "object",
      properties: {
        orgName: { type: "string" },
        states: { type: "array", items: { type: "string" } },
        sociSectors: { type: "array", items: { type: "string" } },
        dependencies: { type: "array", items: { type: "string" } }
      }
    }
  },
  {
    name: "cascade_calibration_ledger",
    description: "Inspect historical forecast Brier calibration score and resolved vs unresolved prediction records.",
    inputSchema: { type: "object", properties: {} }
  },
  {
    name: "cascade_investigate",
    description: "Execute a live Sydney Telegraph specialist Miner investigation (with dual-miner LIS consensus diffing and autonomous next-hop question generation).",
    inputSchema: {
      type: "object",
      properties: {
        incidentId: { type: "string" },
        intent: { type: "string", enum: Object.keys(MINER_ROUTES) },
        question: { type: "string" }
      },
      required: ["intent", "question"]
    }
  }
];

export default async function handler(req, res) {
  res.setHeader("content-type", "application/json; charset=utf-8");
  res.setHeader("cache-control", "no-store");

  if (req.method === "GET") {
    res.statusCode = 200;
    res.end(JSON.stringify({
      ok: true,
      protocol: "Model Context Protocol (JSON-RPC 2.0 over HTTP POST)",
      serverInfo: { name: "telegraph-cascade-mcp", version: "1.0.0" },
      tools: TOOLS
    }));
    return;
  }

  let rpc = {};
  try {
    const chunks = [];
    for await (const ch of req) chunks.push(ch);
    rpc = JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}");
  } catch {
    res.statusCode = 400;
    res.end(JSON.stringify({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } }));
    return;
  }

  const id = rpc.id ?? null;
  const method = rpc.method || "";
  const params = rpc.params || {};

  if (method === "initialize") {
    res.statusCode = 200;
    res.end(JSON.stringify({
      jsonrpc: "2.0",
      id,
      result: {
        protocolVersion: "2024-11-05",
        capabilities: { tools: {} },
        serverInfo: { name: "telegraph-cascade-mcp", version: "1.0.0" }
      }
    }));
    return;
  }

  if (method === "tools/list") {
    res.statusCode = 200;
    res.end(JSON.stringify({ jsonrpc: "2.0", id, result: { tools: TOOLS } }));
    return;
  }

  if (method === "tools/call") {
    const name = params.name;
    const args = params.arguments || {};
    let payload = null;

    if (name === "cascade_list_incidents") {
      const st = args.state ? String(args.state).toUpperCase() : null;
      const list = INCIDENTS.filter((i) => !st || i.affectedStates.includes(st)).map((i) => ({
        id: i.id,
        title: i.title,
        organisation: i.organisation,
        severity: i.severity,
        status: i.status,
        affectedStates: i.affectedStates,
        sociSectors: i.sociSectors,
        whatChanged: i.whatChanged
      }));
      payload = { count: list.length, incidents: list };
    } else if (name === "cascade_get_incident") {
      const inc = INCIDENTS.find((i) => i.id === args.incidentId) || null;
      if (!inc) {
        res.statusCode = 200;
        res.end(JSON.stringify({ jsonrpc: "2.0", id, error: { code: -32602, message: "Unknown incidentId" } }));
        return;
      }
      const sc = args.scenario && inc.scenarios[args.scenario] ? args.scenario : "baseline";
      payload = { selectedScenario: sc, activeScenarioProjection: inc.scenarios[sc], incident: inc };
    } else if (name === "cascade_detonate") {
      payload = simulateDetonation(args.targetId || "sim-aws-syd", args.durationHours || 168, args.customOrg || "");
    } else if (name === "cascade_check_footprint") {
      payload = evaluateFootprint(args);
    } else if (name === "cascade_calibration_ledger") {
      payload = { metrics: computeBrierMetrics(CALIBRATION_LEDGER), ledger: CALIBRATION_LEDGER };
    } else if (name === "cascade_investigate") {
      const inv = await runCascadeInvestigation(args);
      payload = inv.payload;
    } else {
      res.statusCode = 200;
      res.end(JSON.stringify({ jsonrpc: "2.0", id, error: { code: -32601, message: `Unknown tool: ${name}` } }));
      return;
    }

    res.statusCode = 200;
    res.end(JSON.stringify({
      jsonrpc: "2.0",
      id,
      result: {
        content: [{ type: "text", text: JSON.stringify(payload, null, 2) }]
      }
    }));
    return;
  }

  res.statusCode = 200;
  res.end(JSON.stringify({ jsonrpc: "2.0", id, error: { code: -32601, message: `Method not supported: ${method}` } }));
}
