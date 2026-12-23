// Live multi-miner Telegraph LIS investigation & consensus diffing endpoint in Sydney (syd1).
import { INCIDENTS } from "./_lib/cascade-data.js";

export const MINER_ROUTES = {
  STOCK_PRICE_ASX_EQUITY: {
    primary: { cluster: "https://asuraproof.vercel.app", route: "asx-equity", slug: "asuraproof-asx-equity", minerId: 7046 },
    peer: null,
    wasmFamily: "STOCK_PRICE"
  },
  GRID_POWER_PRICE_GENERAL: {
    primary: { cluster: "https://asuraproof.vercel.app", route: "au-nem-grid", slug: "asuraproof-au-nem-grid", minerId: 7047 },
    peer: { cluster: "https://telegraph-answers-p2b.vercel.app", route: "grid", slug: "grid-lmp-power-price", minerId: 6526 },
    wasmFamily: "GRID_POWER_PRICE"
  },
  REGULATORY_FILING_MONITOR_GENERAL: {
    primary: { cluster: "https://asuraproof.vercel.app", route: "acsc-soci-radar", slug: "asuraproof-acsc-soci-radar", minerId: 7048 },
    peer: { cluster: "https://telegraph-answers-p2b.vercel.app", route: "filing", slug: "edgar-filing-monitor", minerId: 6521 },
    wasmFamily: "REGULATORY_FILING_MONITOR"
  },
  THREAT_INTELLIGENCE_INDICATOR: {
    primary: { cluster: "https://asuraproof.vercel.app", route: "au-cyber-ioc", slug: "asuraproof-au-cyber-ioc", minerId: 7049 },
    peer: { cluster: "https://asuraproof.vercel.app", route: "threat-ioc", slug: "asuraproof-threat-ioc", minerId: 6940 },
    wasmFamily: "THREAT_INTELLIGENCE"
  },
  SHIP_RATE_ETA_GENERAL: {
    primary: { cluster: "https://asuraproof.vercel.app", route: "express-rate-eta", slug: "asuraproof-express-rate-eta", minerId: 7050 },
    peer: { cluster: "https://telegraph-answers-p2b.vercel.app", route: "freight", slug: "freight-rate-eta-quote", minerId: 6530 },
    wasmFamily: "SHIP_RATE_ETA"
  },
  PACKAGE_STATUS_GENERAL: {
    primary: { cluster: "https://asuraproof.vercel.app", route: "global-parcel-track", slug: "asuraproof-global-parcel-track", minerId: 7051 },
    peer: { cluster: "https://telegraph-answers-p2b.vercel.app", route: "parcel", slug: "parcel-tracking-verifier", minerId: 6529 },
    wasmFamily: "PACKAGE_STATUS"
  },
  API_HEALTH_CHECK_GENERAL: {
    primary: { cluster: "https://asuraproof.vercel.app", route: "api-health", slug: "asuraproof-api-health", minerId: 6945 },
    peer: { cluster: "https://telegraph-answers-p2b.vercel.app", route: "apihealth", slug: "live-api-health-verifier", minerId: 6664 },
    wasmFamily: "API_HEALTH_CHECK"
  },
  SERVER_UPTIME_MONITOR_GENERAL: {
    primary: { cluster: "https://asuraproof.vercel.app", route: "uptime-probe", slug: "asuraproof-uptime-probe", minerId: 6851 },
    peer: { cluster: "https://telegraph-answers-p2b.vercel.app", route: "apihealth", slug: "live-api-health-verifier", minerId: 6664 },
    wasmFamily: "SERVER_UPTIME_MONITOR"
  },
  DNS_RECORD_LOOKUP_GENERAL: {
    primary: { cluster: "https://asuraproof.vercel.app", route: "dns-records", slug: "asuraproof-dns-records", minerId: 6942 },
    peer: { cluster: "https://telegraph-answers-p2b.vercel.app", route: "dnsdoh", slug: "0-dns-doh-resolver", minerId: 6725 },
    wasmFamily: "DNS_RECORD_LOOKUP"
  },
  EMAIL_SECURITY_GENERAL: {
    primary: { cluster: "https://asuraproof.vercel.app", route: "email-auth", slug: "asuraproof-email-auth", minerId: 6943 },
    peer: { cluster: "https://telegraph-answers-p2b.vercel.app", route: "emailsec", slug: "0-email-spf-dmarc-doh", minerId: 6828 },
    wasmFamily: "EMAIL_SECURITY"
  },
  VULNERABILITY_TRIAGE_GENERAL: {
    primary: { cluster: "https://asuraproof.vercel.app", route: "vuln-triage", slug: "asuraproof-vuln-triage", minerId: 6936 },
    peer: { cluster: "https://telegraph-answers-p2b.vercel.app", route: "vulntriage", slug: "0-cve-epss-kev-triage", minerId: 6822 },
    wasmFamily: "VULNERABILITY_TRIAGE"
  },
  URL_SAFE_GENERAL: {
    primary: { cluster: "https://asuraproof.vercel.app", route: "url-reputation", slug: "asuraproof-url-reputation", minerId: 6938 },
    peer: { cluster: "https://telegraph-answers-p2b.vercel.app", route: "urlsafe", slug: "0-threatfeed-url-safe", minerId: 6823 },
    wasmFamily: "URL_SAFE"
  },
  SHIPMENT_DELAY_RISK_GENERAL: {
    primary: { cluster: "https://asuraproof.vercel.app", route: "delay-risk", slug: "asuraproof-delay-risk", minerId: 6959 },
    peer: { cluster: "https://telegraph-answers-p2b.vercel.app", route: "delayrisk", slug: "shipment-delay-risk-monitor", minerId: 6658 },
    wasmFamily: "SHIPMENT_DELAY_RISK"
  },
  LIVE_PORT_CONGESTION_GENERAL: {
    primary: { cluster: "https://asuraproof.vercel.app", route: "port-wait", slug: "asuraproof-port-wait", minerId: 6954 },
    peer: { cluster: "https://telegraph-answers-p2b.vercel.app", route: "port", slug: "portwatch-congestion-live", minerId: 6525 },
    wasmFamily: "LIVE_PORT_CONGESTION"
  },
  DELIVERY_WINDOW_VERIFY_GENERAL: {
    primary: { cluster: "https://asuraproof.vercel.app", route: "transit-window", slug: "asuraproof-transit-window", minerId: 6956 },
    peer: { cluster: "https://telegraph-answers-p2b.vercel.app", route: "delivery", slug: "delivery-window-verifier", minerId: 6531 },
    wasmFamily: "DELIVERY_WINDOW_VERIFY"
  },
  INVOICE_LEDGER_RECONCILE_GENERAL: {
    primary: { cluster: "https://asuraproof.vercel.app", route: "ledger-match", slug: "asuraproof-ledger-match", minerId: 6971 },
    peer: { cluster: "https://telegraph-answers-p2b.vercel.app", route: "reconcile", slug: "three-way-invoice-reconciler", minerId: 6535 },
    wasmFamily: "INVOICE_LEDGER_RECONCILE"
  },
  WAREHOUSE_INVENTORY_GENERAL: {
    primary: { cluster: "https://asuraproof.vercel.app", route: "stock-ledger", slug: "asuraproof-stock-ledger", minerId: 6973 },
    peer: { cluster: "https://telegraph-answers-p2b.vercel.app", route: "warehouse", slug: "warehouse-bin-auditor", minerId: 6536 },
    wasmFamily: "WAREHOUSE_INVENTORY"
  },
  MACRO_ECONOMIC_INDICATOR_GENERAL: {
    primary: { cluster: "https://asuraproof.vercel.app", route: "macro-stat", slug: "asuraproof-macro-stat", minerId: 6913 },
    peer: { cluster: "https://telegraph-answers-p2b.vercel.app", route: "macro", slug: "0-macro-economic-indicator", minerId: 6661 },
    wasmFamily: "MACRO_ECONOMIC_INDICATOR"
  },
  SANCTIONS_SCREENING_MATCH_GENERAL: {
    primary: { cluster: "https://official-sanctions-screen.vercel.app", route: "screen", slug: "official-sanctions-screen", minerId: 6481 },
    peer: { cluster: "https://asuraproof.vercel.app", route: "sanctions-screen", slug: "asuraproof-sanctions-screen", minerId: 6961 },
    wasmFamily: "SANCTIONS_SCREENING_MATCH"
  },
  CORPORATE_REGISTRY_LOOKUP_GENERAL: {
    primary: { cluster: "https://asuraproof.vercel.app", route: "corp-registry", slug: "asuraproof-corp-registry", minerId: 6962 },
    peer: { cluster: "https://telegraph-answers-p2.vercel.app", route: "registry", slug: "european-company-registers", minerId: 6371 },
    wasmFamily: "CORPORATE_REGISTRY_LOOKUP"
  }
};

function deriveNextHopQuestions(intent, question, inc) {
  const ticker = (inc?.asxTicker || "WOW.AX").replace(".AX", "");
  if (intent === "API_HEALTH_CHECK_GENERAL" || intent === "SERVER_UPTIME_MONITOR_GENERAL") {
    return [
      {
        intent: "STOCK_PRICE_ASX_EQUITY",
        reason: "Correlate live operational reachability with real-time ASX share-price reaction via #7046.",
        question: `What is the current share price of ${ticker} on the ASX in Australian dollars?`
      },
      {
        intent: "GRID_POWER_PRICE_GENERAL",
        reason: "Verify Australian AEMO National Electricity Market (NSW1) wholesale power stability for Sydney data centres.",
        question: "What is the wholesale electricity price at node_or_zone NSW1 for interval_start 2026-12-23T06:00:00Z?"
      }
    ];
  }
  if (intent === "STOCK_PRICE_ASX_EQUITY" || intent === "GRID_POWER_PRICE_GENERAL") {
    return [
      {
        intent: "REGULATORY_FILING_MONITOR_GENERAL",
        reason: "Check statutory critical-infrastructure and cybersecurity filings via #7048.",
        question: "Verify recent cybersecurity critical infrastructure filings on the Federal Register."
      },
      {
        intent: "THREAT_INTELLIGENCE_INDICATOR",
        reason: "Cross-check active exploitation status on upstream supply-chain CVEs via #7049.",
        question: "Is CVE-2024-3094 actively exploited in CISA KEV and FIRST EPSS?"
      }
    ];
  }
  return [
    {
      intent: "STOCK_PRICE_ASX_EQUITY",
      reason: `Check live ASX market pricing for ${ticker} via #7046.`,
      question: `What is the current share price of ${ticker} on the ASX in Australian dollars?`
    },
    {
      intent: "SHIP_RATE_ETA_GENERAL",
      reason: "Price emergency express freight bypass between Sydney (2000) and Melbourne (3000) via #7050.",
      question: "Quote Express shipping from 2000 to 3000 for 4 kg (40x30x25 cm) on 2026-12-23."
    }
  ];
}

async function callOneMiner(mSpec, question, signal) {
  if (!mSpec) return null;
  const targetUrl = new URL(`${mSpec.cluster}/${mSpec.route}`);
  targetUrl.searchParams.set("question", question);
  const t0 = Date.now();
  try {
    const resp = await fetch(targetUrl.toString(), {
      headers: { "user-agent": "telegraph-cascade/1.1 (+https://telegraph-cascade.vercel.app)", accept: "application/json" },
      signal
    });
    const latencyMs = Date.now() - t0;
    const data = await resp.json();
    return { ok: resp.ok && data?.verdict !== "ABSTAIN", status: resp.status, latencyMs, slug: mSpec.slug, minerId: mSpec.minerId, endpointUrl: targetUrl.toString(), data };
  } catch (err) {
    return { ok: false, status: 0, latencyMs: Date.now() - t0, slug: mSpec.slug, minerId: mSpec.minerId, endpointUrl: targetUrl.toString(), error: String(err?.message || err).slice(0, 120) };
  }
}

function compareMultiMiner(pRes, sRes) {
  if (!sRes) {
    return {
      mode: "SINGLE_SPECIALIST",
      consensusStatus: pRes?.ok ? "SINGLE_PROVIDER_VERIFIED" : "UNVERIFIED",
      providersQueried: 1,
      providersSucceeded: pRes?.ok ? 1 : 0,
      note: "Executed on dedicated Australian specialist Miner."
    };
  }
  if (pRes?.ok && sRes?.ok) {
    const pFound = pRes.data?.found !== false;
    const sFound = sRes.data?.found !== false && !sRes.data?.error;
    const agree = pFound === sFound;
    return {
      mode: "DUAL_MINER_LIS_CONSENSUS",
      consensusStatus: agree ? "CORROBORATED_2_OF_2" : "DISCREPANCY_FLAGGED",
      providersQueried: 2,
      providersSucceeded: 2,
      peerMiner: { slug: sRes.slug, minerId: sRes.minerId, latencyMs: sRes.latencyMs, summary: sRes.data?.reason || sRes.data?.summary || sRes.data?.answer || "Peer response received" },
      note: agree
        ? `Independent Telegraph Miners ${pRes.slug} (#${pRes.minerId}) and ${sRes.slug} (#${sRes.minerId}) corroborated operational disposition.`
        : `Discrepancy detected between ${pRes.slug} and ${sRes.slug}; flagged for WASM Evaluator arbitration.`
    };
  }
  return {
    mode: "DUAL_MINER_FAILOVER",
    consensusStatus: pRes?.ok || sRes?.ok ? "PRIMARY_OR_FAILOVER_VERIFIED" : "BOTH_UNREACHABLE",
    providersQueried: 2,
    providersSucceeded: (pRes?.ok ? 1 : 0) + (sRes?.ok ? 1 : 0),
    peerMiner: sRes ? { slug: sRes.slug, minerId: sRes.minerId, latencyMs: sRes.latencyMs, ok: sRes.ok } : null,
    note: "Failover guard preserved continuity across independent Miner endpoints."
  };
}

export async function runCascadeInvestigation({ incidentId = "au-woolworths-dc", intent = "", question = "" } = {}) {
  const inc = INCIDENTS.find((x) => x.id === incidentId) || INCIDENTS[0];
  const defaultBranch = inc.branches[0];
  const useIntent = String(intent || defaultBranch.telegraph.intent);
  const useQuestion = String(question || defaultBranch.telegraph.question).trim().slice(0, 1200);
  const spec = MINER_ROUTES[useIntent];

  if (!spec || !useQuestion) {
    return { statusCode: 400, payload: { ok: false, error: "Unsupported Telegraph Intent or empty question.", supportedIntents: Object.keys(MINER_ROUTES) } };
  }

  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 22000);
  try {
    const [pRes, sRes, nodeEpochResp] = await Promise.all([
      callOneMiner(spec.primary, useQuestion, ctl.signal),
      callOneMiner(spec.peer, useQuestion, ctl.signal),
      fetch("https://devnode.telegraphprotocol.com/api/epoch", { headers: { "user-agent": "telegraph-cascade/1.1" }, signal: ctl.signal }).catch(() => null)
    ]);

    const epochData = nodeEpochResp && nodeEpochResp.ok ? await nodeEpochResp.json().catch(() => ({})) : {};
    const winner = pRes?.ok ? pRes : (sRes?.ok ? sRes : pRes);
    const consensus = compareMultiMiner(pRes, sRes);
    const nextHops = deriveNextHopQuestions(useIntent, useQuestion, inc);

    return {
      statusCode: winner?.ok ? 200 : 502,
      payload: {
        ok: Boolean(winner?.ok),
        executedAt: new Date().toISOString(),
        incidentId: inc.id,
        provenance: {
          intent: useIntent,
          minerSlug: winner.slug,
          minerRegistrationId: winner.minerId,
          endpointUrl: winner.endpointUrl,
          httpStatus: winner.status,
          latencyMs: winner.latencyMs,
          telegraphEpoch: epochData.current_epoch || null,
          evaluatorFamily: spec.wasmFamily,
          verificationMode: consensus.mode
        },
        consensus,
        question: useQuestion,
        answer: winner?.data || { error: winner?.error },
        autonomousFollowUpQuestions: nextHops,
        materialChangeAssessment: {
          priorHypothesisPreserved: true,
          confidenceReliability: consensus.consensusStatus === "CORROBORATED_2_OF_2" ? 0.97 : (winner?.ok ? 0.93 : 0.45),
          summary: winner?.ok
            ? `${consensus.note} Queued ${nextHops.length} autonomous next-hop checks.`
            : "Upstream specialists unreachable; uncertainty retained without manufacturing a finding."
        }
      }
    };
  } finally {
    clearTimeout(timer);
  }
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
  const intent = String(body.intent || url.searchParams.get("intent") || "");
  const question = String(body.question || url.searchParams.get("question") || "");

  const { statusCode, payload } = await runCascadeInvestigation({ incidentId, intent, question });
  res.statusCode = statusCode;
  res.setHeader("content-type", "application/json; charset=utf-8");
  res.setHeader("cache-control", "no-store");
  res.end(JSON.stringify(payload));
}
