// SPDX-License-Identifier: LicenseRef-zkasuran-SAND-1.0
import fs from "node:fs";
import path from "node:path";
import { bounded } from "./_lib/io.js";

const CISA_KEV_URL = "https://www.cisa.gov/sites/default/files/feeds/known_exploited_vulnerabilities.json";
const TELEGRAPH_API = "https://devnode.telegraphprotocol.com/api";
const TIMEOUT_MS = 3500;

const CORE_TICKERS = [
  ["WOW", "Woolworths Group", "Food & grocery"],
  ["NAB", "National Australia Bank", "Banking"],
  ["WES", "Wesfarmers", "Retail & hardware"],
  ["TLS", "Telstra Group", "Telecommunications"],
  ["CBA", "Commonwealth Bank", "Banking"],
];

const TELEGRAPH_MINERS = [
  { registrationId: 5230, slug: "zk-docgraph", role: "Document extraction" },
  { registrationId: 6659, slug: "structured-content-extractor", role: "Structured extraction" },
  { registrationId: 6835, slug: "asuraproof-uptime-probe", role: "Service availability" },
  { registrationId: 7046, slug: "asuraproof-asx-equity", role: "ASX market quotes" },
];

const AU_SOCI_RULES = [
  {
    sector: "Communications & cloud",
    re: /\b(cisco|fortinet|palo alto|juniper|ivanti|citrix|vmware|broadcom|f5|sonicwall|checkpoint|cloudflare|mikrotik|netgear|watchguard)\b/i,
  },
  {
    sector: "Enterprise & government IT",
    re: /\b(microsoft|servicenow|oracle|sap|atlassian|adobe|ibm|salesforce|workday|sharepoint|exchange|windows|apple|google|chrome|linux|apache|nginx)\b/i,
  },
  {
    sector: "Data storage & media",
    re: /\b(quantum|netapp|veeam|commvault|synology|qnap|dell|hewlett|hpe|pure storage|movable type|six apart|wordpress|drupal)\b/i,
  },
  {
    sector: "Critical infrastructure & OT",
    re: /\b(siemens|schneider|rockwell|honeywell|abb|ge |scada|modbus|bacnet|plc|industrial)\b/i,
  },
];

const FALLBACK_KEV = {
  catalogVersion: "2026.12.23",
  dateReleased: "2026-12-23T17:48:01Z",
  totalCount: 1867,
  source: "baked-fallback",
  items: [
    {
      cveId: "CVE-2026-156442",
      vendor: "Quantum",
      product: "CatDV",
      name: "Quantum CatDV Server SQL Injection",
      dateAdded: "2026-12-23",
      dueDate: "2026-12-26",
      ransomwareUse: "Unknown",
      sociRelevance: "Data storage & media",
      url: "https://nvd.nist.gov/vuln/detail/CVE-2026-156442",
    },
    {
      cveId: "CVE-2026-156441",
      vendor: "Quantum",
      product: "CatDV",
      name: "Quantum CatDV Server Missing Authentication",
      dateAdded: "2026-12-23",
      dueDate: "2026-12-26",
      ransomwareUse: "Unknown",
      sociRelevance: "Data storage & media",
      url: "https://nvd.nist.gov/vuln/detail/CVE-2026-156441",
    },
    {
      cveId: "CVE-2026-138442",
      vendor: "ServiceNow",
      product: "ServiceNow AI Platform",
      name: "ServiceNow AI Platform Unsafe Reflection",
      dateAdded: "2026-12-22",
      dueDate: "2026-12-25",
      ransomwareUse: "Unknown",
      sociRelevance: "Enterprise & government IT",
      url: "https://nvd.nist.gov/vuln/detail/CVE-2026-138442",
    },
    {
      cveId: "CVE-2026-145459",
      vendor: "Apple",
      product: "iOS and iPadOS",
      name: "Apple iOS and iPadOS SQL Injection",
      dateAdded: "2026-12-22",
      dueDate: "2026-12-25",
      ransomwareUse: "Unknown",
      sociRelevance: "Enterprise & government IT",
      url: "https://nvd.nist.gov/vuln/detail/CVE-2026-145459",
    },
  ],
};

function readBakedQuotes() {
  try {
    const p = path.join(process.cwd(), "public", "data", "cascade-mcp-receipts.json");
    const data = JSON.parse(fs.readFileSync(p, "utf8"));
    return Object.fromEntries((data.asx_quotes || []).map((q) => [q.code, q]));
  } catch {
    return {};
  }
}

function classifySociRelevance(vuln) {
  const haystack = `${vuln.vendorProject || ""} ${vuln.product || ""} ${vuln.vulnerabilityName || ""}`;
  for (const rule of AU_SOCI_RULES) {
    if (rule.re.test(haystack)) return rule.sector;
  }
  return "General AU enterprise";
}

async function fetchJsonTimed(url, limit = 180000, headers = {}) {
  const started = Date.now();
  const res = await fetch(url, {
    redirect: "error",
    signal: AbortSignal.timeout(TIMEOUT_MS),
    headers: { "user-agent": "Mozilla/5.0", accept: "application/json", ...headers },
  });
  if (!res.ok) throw Error(`HTTP ${res.status}`);
  const raw = await bounded(res.body, limit);
  return { data: JSON.parse(raw), latencyMs: Date.now() - started };
}

async function pullCisaKev() {
  const started = Date.now();
  try {
    const { data, latencyMs } = await fetchJsonTimed(CISA_KEV_URL, 4_500_000);
    const vulns = Array.isArray(data?.vulnerabilities) ? data.vulnerabilities : [];
    if (!vulns.length) throw Error("Empty KEV feed");
    const recent = [...vulns]
      .sort((a, b) => String(b.dateAdded || "").localeCompare(String(a.dateAdded || "")))
      .slice(0, 6)
      .map((v) => ({
        cveId: String(v.cveID || ""),
        vendor: String(v.vendorProject || ""),
        product: String(v.product || ""),
        name: String(v.vulnerabilityName || "").slice(0, 140),
        dateAdded: String(v.dateAdded || ""),
        dueDate: String(v.dueDate || ""),
        ransomwareUse: String(v.knownRansomwareCampaignUse || "Unknown"),
        sociRelevance: classifySociRelevance(v),
        url: /^CVE-\d{4}-\d+$/.test(String(v.cveID || ""))
          ? `https://nvd.nist.gov/vuln/detail/${v.cveID}`
          : "https://www.cisa.gov/known-exploited-vulnerabilities-catalog",
      }));
    return {
      ok: true,
      source: "live-cisa-kev",
      latencyMs,
      catalogVersion: String(data.catalogVersion || ""),
      dateReleased: String(data.dateReleased || ""),
      totalCount: Number(data.count || vulns.length),
      items: recent,
    };
  } catch {
    return {
      ok: false,
      latencyMs: Date.now() - started,
      ...FALLBACK_KEV,
    };
  }
}

async function pullAsxQuotes() {
  const bakedMap = readBakedQuotes();
  const started = Date.now();
  const quotes = await Promise.all(
    CORE_TICKERS.map(async ([code, name, sector]) => {
      const qStart = Date.now();
      try {
        const url = `https://asx.api.markitdigital.com/asx-research/1.0/companies/${code}/header`;
        const { data, latencyMs } = await fetchJsonTimed(url, 65536);
        const d = data?.data || {};
        if (d.symbol !== code || !Number.isFinite(d.priceLast) || d.priceLast <= 0) {
          throw Error("Empty quote");
        }
        return {
          ticker: `${code}.AX`,
          code,
          name: d.displayName || name,
          sector,
          priceAud: Number(d.priceLast),
          changeAud: Number(d.priceChange || 0),
          changePct: Number(Number(d.priceChangePercent || 0).toFixed(3)),
          volume: Number(d.volume || 0),
          source: "live-asx-markit",
          latencyMs,
        };
      } catch {
        const b = bakedMap[code] || {};
        return {
          ticker: `${code}.AX`,
          code,
          name: b.name || name,
          sector,
          priceAud: Number.isFinite(b.price_aud) ? Number(b.price_aud) : null,
          changeAud: Number(b.change_aud || 0),
          changePct: Number(b.change_pct || 0),
          volume: Number(b.volume || 0),
          source: "baked-snapshot",
          latencyMs: Date.now() - qStart,
        };
      }
    }),
  );
  const liveCount = quotes.filter((q) => q.source === "live-asx-markit").length;
  return {
    ok: liveCount > 0,
    source: liveCount > 0 ? "live-asx-markit" : "baked-snapshot",
    liveCount,
    totalCount: quotes.length,
    latencyMs: Date.now() - started,
    quotes,
  };
}

async function pullTelegraphTelemetry() {
  const started = Date.now();
  const [epochRes, ...minerResults] = await Promise.all([
    fetchJsonTimed(`${TELEGRAPH_API}/epoch`, 32768)
      .then(({ data, latencyMs }) => ({ ok: true, data, latencyMs }))
      .catch(() => ({ ok: false, data: null, latencyMs: Date.now() - started })),
    ...TELEGRAPH_MINERS.map(async (m) => {
      const mStart = Date.now();
      try {
        const { data, latencyMs } = await fetchJsonTimed(`${TELEGRAPH_API}/miners/${m.registrationId}`, 65536);
        const miner = data?.miner || {};
        const verified =
          miner.slug === m.slug && Number(miner.registration_id) === m.registrationId;
        return {
          registrationId: m.registrationId,
          slug: m.slug,
          role: m.role,
          status: verified ? String(miner.activation_status || "unknown") : "unverified",
          latencyMs,
          live: verified,
        };
      } catch {
        return {
          registrationId: m.registrationId,
          slug: m.slug,
          role: m.role,
          status: "offline",
          latencyMs: Date.now() - mStart,
          live: false,
        };
      }
    }),
  ]);

  const currentEpoch = Number.isInteger(epochRes.data?.current_epoch) ? epochRes.data.current_epoch : null;
  const activeMiners = minerResults.filter((m) => m.status === "active").length;
  const reachableMiners = minerResults.filter((m) => m.live).length;

  return {
    ok: currentEpoch !== null || reachableMiners > 0,
    source: currentEpoch !== null ? "live-telegraph-devnode" : "unavailable",
    latencyMs: Date.now() - started,
    epoch: currentEpoch,
    settlementEpoch: Number.isInteger(epochRes.data?.settlement_epoch)
      ? epochRes.data.settlement_epoch
      : null,
    nextEpochAt: typeof epochRes.data?.next_epoch_at === "string" ? epochRes.data.next_epoch_at : null,
    timeUntilNextEpoch:
      typeof epochRes.data?.time_until_next_epoch === "string"
        ? epochRes.data.time_until_next_epoch
        : null,
    activeMiners,
    reachableMiners,
    totalMiners: minerResults.length,
    miners: minerResults,
  };
}

export async function collectLiveFeed() {
  const started = Date.now();
  const [kev, markets, telegraph] = await Promise.all([
    pullCisaKev(),
    pullAsxQuotes(),
    pullTelegraphTelemetry(),
  ]);

  const liveChannels = [kev.ok, markets.ok, telegraph.ok].filter(Boolean).length;
  const status = liveChannels === 3 ? "live" : liveChannels > 0 ? "degraded" : "snapshot";

  return {
    ok: true,
    status,
    fetchedAt: new Date().toISOString(),
    durationMs: Date.now() - started,
    cacheTtlSeconds: 300,
    summary: {
      liveChannels,
      totalChannels: 3,
      kevCatalogVersion: kev.catalogVersion,
      kevTotalCount: kev.totalCount,
      asxLiveQuotes: markets.liveCount,
      telegraphEpoch: telegraph.epoch,
      activeMiners: telegraph.activeMiners,
    },
    kev,
    markets,
    telegraph,
  };
}

export const config = { maxDuration: 25 };

export default async function handler(req, res) {
  if (req.method && req.method !== "GET" && req.method !== "HEAD") {
    res.statusCode = 405;
    res.setHeader("content-type", "application/json; charset=utf-8");
    res.setHeader("cache-control", "no-store");
    res.end(JSON.stringify({ ok: false, error: "Method not allowed" }));
    return;
  }

  try {
    const payload = await collectLiveFeed();
    res.statusCode = 200;
    res.setHeader("content-type", "application/json; charset=utf-8");
    res.setHeader("cache-control", "s-maxage=300, stale-while-revalidate=600");
    res.end(req.method === "HEAD" ? "" : JSON.stringify(payload));
  } catch {
    res.statusCode = 503;
    res.setHeader("content-type", "application/json; charset=utf-8");
    res.setHeader("cache-control", "no-store");
    res.end(JSON.stringify({ ok: false, error: "Live feed unavailable" }));
  }
}
