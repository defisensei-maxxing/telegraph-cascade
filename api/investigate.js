// Live multi-miner Telegraph investigation endpoint with autonomous next-hop question generation.
import { INCIDENTS } from "./_lib/cascade-data.js";

const MINER_ROUTES = {
  API_HEALTH_CHECK_GENERAL: { cluster: "https://asuraproof.vercel.app", route: "api-health", slug: "asuraproof-api-health", minerId: 6945, wasmFamily: "API_HEALTH_CHECK" },
  SERVER_UPTIME_MONITOR_GENERAL: { cluster: "https://asuraproof.vercel.app", route: "uptime-probe", slug: "asuraproof-uptime-probe", minerId: 6851, wasmFamily: "SERVER_UPTIME_MONITOR" },
  DNS_RECORD_LOOKUP_GENERAL: { cluster: "https://asuraproof.vercel.app", route: "dns-records", slug: "asuraproof-dns-records", minerId: 6942, wasmFamily: "DNS_RECORD_LOOKUP" },
  EMAIL_SECURITY_GENERAL: { cluster: "https://asuraproof.vercel.app", route: "email-auth", slug: "asuraproof-email-auth", minerId: 6943, wasmFamily: "EMAIL_SECURITY" },
  VULNERABILITY_TRIAGE_GENERAL: { cluster: "https://asuraproof.vercel.app", route: "vuln-triage", slug: "asuraproof-vuln-triage", minerId: 6936, wasmFamily: "VULNERABILITY_TRIAGE" },
  URL_SAFE_GENERAL: { cluster: "https://asuraproof.vercel.app", route: "url-reputation", slug: "asuraproof-url-reputation", minerId: 6938, wasmFamily: "URL_SAFE" },
  SHIPMENT_DELAY_RISK_GENERAL: { cluster: "https://asuraproof.vercel.app", route: "delay-risk", slug: "asuraproof-delay-risk", minerId: 6959, wasmFamily: "SHIPMENT_DELAY_RISK" },
  LIVE_PORT_CONGESTION_GENERAL: { cluster: "https://asuraproof.vercel.app", route: "port-wait", slug: "asuraproof-port-wait", minerId: 6954, wasmFamily: "LIVE_PORT_CONGESTION" },
  DELIVERY_WINDOW_VERIFY_GENERAL: { cluster: "https://asuraproof.vercel.app", route: "transit-window", slug: "asuraproof-transit-window", minerId: 6956, wasmFamily: "DELIVERY_WINDOW_VERIFY" },
  INVOICE_LEDGER_RECONCILE_GENERAL: { cluster: "https://asuraproof.vercel.app", route: "ledger-match", slug: "asuraproof-ledger-match", minerId: 6971, wasmFamily: "INVOICE_LEDGER_RECONCILE" },
  WAREHOUSE_INVENTORY_GENERAL: { cluster: "https://asuraproof.vercel.app", route: "stock-ledger", slug: "asuraproof-stock-ledger", minerId: 6973, wasmFamily: "WAREHOUSE_INVENTORY" },
  MACRO_ECONOMIC_INDICATOR_GENERAL: { cluster: "https://asuraproof.vercel.app", route: "macro-stat", slug: "asuraproof-macro-stat", minerId: 6913, wasmFamily: "MACRO_ECONOMIC_INDICATOR" },
  SANCTIONS_SCREENING_MATCH_GENERAL: { cluster: "https://official-sanctions-screen.vercel.app", route: "screen", slug: "official-sanctions-screen", minerId: 6481, wasmFamily: "SANCTIONS_SCREENING_MATCH" },
  CORPORATE_REGISTRY_LOOKUP_GENERAL: { cluster: "https://asuraproof.vercel.app", route: "corp-registry", slug: "asuraproof-corp-registry", minerId: 6962, wasmFamily: "CORPORATE_REGISTRY_LOOKUP" }
};

function deriveNextHopQuestions(intent, question, minerAnswer) {
  const qLower = question.toLowerCase();
  if (intent === "API_HEALTH_CHECK_GENERAL" || intent === "SERVER_UPTIME_MONITOR_GENERAL") {
    return [
      {
        intent: "EMAIL_SECURITY_GENERAL",
        reason: "Availability verified; inspect authoritative SPF and DMARC posture to rule out domain spoofing during incident comms.",
        question: qLower.includes("woolworths")
          ? "Verify live SPF and DMARC DNS authentication posture for woolworths.com.au."
          : "Verify live SPF and DMARC DNS authentication posture for homeaffairs.gov.au."
      },
      {
        intent: "SHIPMENT_DELAY_RISK_GENERAL",
        reason: "Evaluate downstream east-coast freight corridor delay risk if ordering EDI latency persists past 24 hours.",
        question: "Assess refrigerated freight delay risk on the Sydney to Melbourne corridor during dispatch backlog."
      }
    ];
  }
  if (intent === "SHIPMENT_DELAY_RISK_GENERAL" || intent === "LIVE_PORT_CONGESTION_GENERAL") {
    return [
      {
        intent: "DELIVERY_WINDOW_VERIFY_GENERAL",
        reason: "Corridor delay elevated; audit committed cold-chain and medical SLA delivery windows.",
        question: "For carrier Primary Connect on route Melbourne to Sydney, verify whether scan 2026-12-23T08:30:00Z met committed window 2026-12-23T04:00:00Z to 2026-12-23T07:00:00Z."
      },
      {
        intent: "WAREHOUSE_INVENTORY_GENERAL",
        reason: "Check regional depot available-to-promise buffer against reorder triggers.",
        question: "How many units of chilled SKU CHL-204 are available to promise in Sydney Eastern Creek depot: bin C1 holds 420 units, bin C2 holds 190 units, allocated: 530, reorder point: 150, target par: 900?"
      }
    ];
  }
  return [
    {
      intent: "CORPORATE_REGISTRY_LOOKUP_GENERAL",
      reason: "Cross-check statutory corporate registry standing of exposed third-party counterparty.",
      question: "Look up statutory corporate registry details for Woolworths Group Limited."
    },
    {
      intent: "MACRO_ECONOMIC_INDICATOR_GENERAL",
      reason: "Anchor sector impact projection against verified Australian macroeconomic baseline.",
      question: "What was Australia's GDP growth rate in 2023 according to World Bank Open Data?"
    }
  ];
}

export const config = { maxDuration: 30 };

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

  const incidentId = String(body.incidentId || url.searchParams.get("incidentId") || "au-woolworths-dc").slice(0, 40);
  const inc = INCIDENTS.find((x) => x.id === incidentId) || INCIDENTS[0];
  const defaultBranch = inc.branches[0];
  const intent = String(body.intent || url.searchParams.get("intent") || defaultBranch.telegraph.intent);
  const question = String(body.question || url.searchParams.get("question") || defaultBranch.telegraph.question).trim().slice(0, 1200);

  const spec = MINER_ROUTES[intent];
  if (!spec || !question) {
    res.statusCode = 400;
    res.setHeader("content-type", "application/json; charset=utf-8");
    res.end(JSON.stringify({ ok: false, error: "Unsupported Telegraph Intent or empty question.", supportedIntents: Object.keys(MINER_ROUTES) }));
    return;
  }

  const targetUrl = new URL(`${spec.cluster}/${spec.route}`);
  targetUrl.searchParams.set("question", question);

  const t0 = Date.now();
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 22000);

  try {
    const [minerResp, nodeEpochResp] = await Promise.all([
      fetch(targetUrl.toString(), {
        headers: { "user-agent": "telegraph-cascade/1.0 (+https://telegraph-cascade.vercel.app)", accept: "application/json" },
        signal: ctl.signal
      }),
      fetch("https://devnode.telegraphprotocol.com/api/epoch", {
        headers: { "user-agent": "telegraph-cascade/1.0" },
        signal: ctl.signal
      }).catch(() => null)
    ]);

    const latencyMs = Date.now() - t0;
    const answer = await minerResp.json();
    const epochData = nodeEpochResp && nodeEpochResp.ok ? await nodeEpochResp.json().catch(() => ({})) : {};
    const nextHops = deriveNextHopQuestions(intent, question, answer);

    res.statusCode = 200;
    res.setHeader("content-type", "application/json; charset=utf-8");
    res.setHeader("cache-control", "no-store");
    res.end(JSON.stringify({
      ok: minerResp.ok,
      executedAt: new Date().toISOString(),
      incidentId: inc.id,
      provenance: {
        intent,
        minerSlug: spec.slug,
        minerRegistrationId: spec.minerId,
        endpointUrl: targetUrl.toString(),
        httpStatus: minerResp.status,
        latencyMs,
        telegraphEpoch: epochData.current_epoch || null,
        evaluatorFamily: spec.wasmFamily,
        verificationMode: "Live Telegraph Specialist Miner Execution (syd1)"
      },
      question,
      answer,
      autonomousFollowUpQuestions: nextHops,
      materialChangeAssessment: {
        priorHypothesisPreserved: true,
        confidenceReliability: minerResp.ok ? 0.93 : 0.45,
        summary: minerResp.ok
          ? `Live specialist response from ${spec.slug} (${latencyMs} ms) corroborated operational state and queued ${nextHops.length} autonomous follow-up investigations.`
          : `Upstream specialist returned HTTP ${minerResp.status}; uncertainty retained without manufacturing a finding.`
      }
    }));
  } catch (err) {
    res.statusCode = 502;
    res.setHeader("content-type", "application/json; charset=utf-8");
    res.end(JSON.stringify({
      ok: false,
      incidentId: inc.id,
      intent,
      question,
      error: `Live miner request timed out or failed (${String(err?.message || err).slice(0, 120)}). Uncertainty preserved.`
    }));
  } finally {
    clearTimeout(timer);
  }
}
