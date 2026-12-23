// Model Context Protocol (MCP) JSON-RPC 2.0 HTTP endpoint for external autonomous agents.
import { simulateDetonation, evaluateFootprint, replay, SHARED_INFRASTRUCTURE } from "./_lib/cascade-data.js";
import { feed } from "./_lib/signals.js";
import { collectLiveFeed } from "./live-feed.js";
import { current } from "./_lib/current.js";
import { input } from "./_lib/io.js";
import { runCascadeInvestigation, MINER_ROUTES } from "./investigate.js";

const TOOLS = [
  {
    name: "cascade_signals",
    description: "Read dated monitoring events, change history and updated regional scores.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "cascade_live_pulse",
    description:
      "Fetch live CISA KEV advisories, core ASX ticker quotes and Telegraph epoch and specialist miner status.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "cascade_list_incidents",
    description:
      "List active and historical Australian cyber incidents, affected states, SOCI Act sectors and latest material deltas.",
    inputSchema: {
      type: "object",
      properties: {
        state: {
          type: "string",
          description: "Optional Australian state code filter (NSW, VIC, QLD, WA, SA, TAS, ACT, NT)",
        },
      },
    },
  },
  {
    name: "cascade_get_incident",
    description:
      "Retrieve multi-order consequence graph, best/baseline/worst scenarios, provenance and Follow-the-Money analysis for one incident.",
    inputSchema: {
      type: "object",
      properties: {
        incidentId: { type: "string" },
        replay_step: { type: "integer", minimum: 0 },
        scenario: { type: "string", enum: ["best", "baseline", "worst"] },
      },
      required: ["incidentId"],
    },
  },
  {
    name: "cascade_detonate",
    description:
      "Simulate a 24h, 168h (7d) or 720h (30d) disruption across Australian critical infrastructure dependencies (tagged demo simulation).",
    inputSchema: {
      type: "object",
      properties: {
        targetId: { type: "string", enum: ["sim-aws-syd", "sim-port-mel", "sim-npp-rail"] },
        durationHours: { type: "number", enum: [24, 168, 720] },
        customOrg: { type: "string" },
      },
      required: ["targetId"],
    },
  },
  {
    name: "cascade_check_footprint",
    description:
      "Evaluate direct and indirect enterprise or government exposure across Australian states, SOCI Act sectors and shared dependencies.",
    inputSchema: {
      type: "object",
      properties: {
        orgName: { type: "string" },
        states: { type: "array", items: { type: "string" } },
        sociSectors: { type: "array", items: { type: "string" } },
        dependencies: { type: "array", items: { type: "string" } },
      },
    },
  },
  {
    name: "cascade_calibration_ledger",
    description:
      "Inspect historical forecast Brier calibration score and resolved vs unresolved prediction records.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "cascade_investigate",
    description:
      "Compare Telegraph source extractions against an incident publisher or check an ASX price. Set follow for one automatic follow-up.",
    inputSchema: {
      type: "object",
      properties: {
        incidentId: { type: "string" },
        intent: { type: "string", enum: Object.keys(MINER_ROUTES) },
        follow: { type: "boolean" },
        sourceKey: { type: "string" },
        question: { type: "string" },
      },
      required: ["incidentId"],
    },
  },
];

export default async function handler(req, res) {
  res.setHeader("content-type", "application/json; charset=utf-8");
  res.setHeader("cache-control", "no-store");

  if (req.method === "GET") {
    res.statusCode = 200;
    res.end(
      JSON.stringify({
        ok: true,
        protocol: "Model Context Protocol (JSON-RPC 2.0 over HTTP POST)",
        serverInfo: { name: "telegraph-cascade-mcp", version: "1.0.0" },
        tools: TOOLS,
      }),
    );
    return;
  }

  let rpc = {};
  try {
    rpc = await input(req);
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
    res.end(
      JSON.stringify({
        jsonrpc: "2.0",
        id,
        result: {
          protocolVersion: "2024-11-05",
          capabilities: { tools: {} },
          serverInfo: { name: "telegraph-cascade-mcp", version: "1.0.0" },
        },
      }),
    );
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
    if (
      typeof name !== "string" ||
      typeof args !== "object" ||
      Array.isArray(args) ||
      [
        "orgName",
        "state",
        "customOrg",
        "intent",
        "sourceKey",
        "question",
        "incidentId",
        "scenario",
        "targetId",
      ].some((k) => k in args && typeof args[k] !== "string") ||
      (args.durationHours !== undefined && ![24, 168, 720].includes(args.durationHours)) ||
      (args.replay_step !== undefined && !Number.isInteger(args.replay_step))
    ) {
      res.end(
        JSON.stringify({ jsonrpc: "2.0", id, error: { code: -32602, message: "Invalid tool arguments" } }),
      );
      return;
    }
    let payload = null;

    if (name === "cascade_signals") {
      try {
        payload = await feed();
      } catch {
        payload = { ok: false, error: "Monitor unavailable" };
      }
    } else if (name === "cascade_live_pulse") {
      try {
        payload = await collectLiveFeed();
      } catch {
        payload = { ok: false, error: "Live pulse unavailable" };
      }
    } else if (name === "cascade_list_incidents") {
      const st = args.state ? String(args.state).toUpperCase() : null;
      const list = (await current()).incidents
        .filter((i) => !st || i.affectedStates.includes(st) || !i.affectedStates.length)
        .map((i) => ({
          id: i.id,
          title: i.title,
          organisation: i.organisation,
          severity: i.severity,
          status: i.status,
          affectedStates: i.affectedStates,
          regionScope: i.regionScope,
          sociSectors: i.sociSectors,
          whatChanged: i.whatChanged,
        }));
      payload = { count: list.length, incidents: list };
    } else if (name === "cascade_get_incident") {
      const inc = (await current()).incidents.find((i) => i.id === args.incidentId) || null;
      if (!inc) {
        res.statusCode = 200;
        res.end(JSON.stringify({ jsonrpc: "2.0", id, error: { code: -32602, message: "Unknown incidentId" } }));
        return;
      }
      const sc = ["best", "worst"].includes(args.scenario) ? args.scenario : "baseline";
      payload =
        args.replay_step != null
          ? { incident: replay(inc, args.replay_step) }
          : {
              selectedScenario: sc,
              activeScenarioProjection: inc.scenarios[sc],
              incident: inc,
              dependencies: SHARED_INFRASTRUCTURE.filter((d) => d.incidentId === inc.id),
            };
    } else if (name === "cascade_detonate") {
      payload = simulateDetonation(
        args.targetId || "sim-aws-syd",
        args.durationHours || 168,
        (args.customOrg || "").slice(0, 80),
      );
    } else if (name === "cascade_check_footprint") {
      payload = evaluateFootprint(args, (await current()).incidents);
    } else if (name === "cascade_calibration_ledger") {
      try {
        payload = (await feed()).calibration;
      } catch {
        payload = { ok: false, error: "Monitor unavailable" };
      }
    } else if (name === "cascade_investigate") {
      const inv = await runCascadeInvestigation(args);
      payload = inv.payload;
    } else {
      res.statusCode = 200;
      res.end(
        JSON.stringify({ jsonrpc: "2.0", id, error: { code: -32601, message: `Unknown tool: ${name}` } }),
      );
      return;
    }

    res.statusCode = 200;
    res.end(
      JSON.stringify({
        jsonrpc: "2.0",
        id,
        result: {
          content: [{ type: "text", text: JSON.stringify(payload, null, 2) }],
        },
      }),
    );
    return;
  }

  res.statusCode = 200;
  res.end(
    JSON.stringify({ jsonrpc: "2.0", id, error: { code: -32601, message: `Method not supported: ${method}` } }),
  );
}
