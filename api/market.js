// SPDX-License-Identifier: Apache-2.0
import fs from "node:fs";
import path from "node:path";
import { HISTORICAL_BENCHMARKS, INCIDENTS } from "./_lib/cascade-data.js";
import { bounded } from "./_lib/io.js";

const TICKERS = [
  ["WOW", "Woolworths Group Ltd", "Food and Grocery Retail"],
  ["COL", "Coles Group Ltd", "Food and Grocery Retail"],
  ["NAB", "National Australia Bank Ltd", "Banking and Payment Rails"],
  ["CBA", "Commonwealth Bank of Australia", "Banking and Payment Rails"],
  ["WES", "Wesfarmers Ltd (Bunnings / Kmart)", "Hardware, Trade and Retail"],
  ["TLS", "Telstra Group Ltd", "Telecommunications and Sovereign Fibre"],
  ["NXT", "NEXTDC Ltd", "Sovereign Data Centres (AU)"],
  ["QUB", "Qube Holdings Ltd", "Ports, Intermodal and Bulk Logistics"],
];

function readBakedQuotes() {
  try {
    const p = path.join(process.cwd(), "public", "data", "cascade-mcp-receipts.json");
    return JSON.parse(fs.readFileSync(p, "utf8")).asx_quotes || [];
  } catch {
    return [];
  }
}

export const config = { maxDuration: 25 };

export default async function handler(req, res) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 9000);
  const baked = readBakedQuotes();
  const bakedMap = Object.fromEntries(baked.map((q) => [q.code, q]));

  try {
    const live = await Promise.all(
      TICKERS.map(async ([sym, name, sector]) => {
        try {
          const u = `https://asx.api.markitdigital.com/asx-research/1.0/companies/${sym}/header`;
          const r = await fetch(u, {
            headers: { "user-agent": "Mozilla/5.0", accept: "application/json" },
            signal: ctl.signal,
          });
          if (!r.ok) throw new Error(`HTTP ${r.status}`);
          const d = JSON.parse(await bounded(r.body))?.data || {};
          if (d.symbol !== sym || !Number.isFinite(d.priceLast) || d.priceLast <= 0)
            throw new Error("empty quote");
          return {
            ticker: `${sym}.AX`,
            code: sym,
            name: d.displayName || name,
            sector,
            priceAud: Number(d.priceLast),
            changeAud: Number(d.priceChange || 0),
            changePct: Number(Number(d.priceChangePercent || 0).toFixed(3)),
            volume: Number(d.volume || 0),
            marketCapAud: Number(d.marketCap || 0),
            source: "live-asx-markit",
            fetchedAt: new Date().toISOString(),
          };
        } catch {
          const b = bakedMap[sym] || {};
          return {
            ticker: `${sym}.AX`,
            code: sym,
            name: b.name || name,
            sector,
            priceAud: b.price_aud || null,
            changeAud: b.change_aud || 0,
            changePct: b.change_pct || 0,
            volume: b.volume || 0,
            marketCapAud: b.market_cap_aud || 0,
            source: "baked-snapshot",
            fetchedAt: b.fetched_at || null,
          };
        }
      }),
    );

    res.statusCode = 200;
    res.setHeader("content-type", "application/json; charset=utf-8");
    res.setHeader("cache-control", "s-maxage=60, max-age=0, must-revalidate");
    res.end(
      JSON.stringify({
        ok: true,
        quotes: live,
        incidentFlows: INCIDENTS.map((i) => ({
          id: i.id,
          title: i.title,
          organisation: i.organisation,
          money: i.money,
        })),
        historicalBenchmarks: HISTORICAL_BENCHMARKS,
      }),
    );
  } finally {
    clearTimeout(timer);
  }
}
