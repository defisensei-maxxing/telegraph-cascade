// SPDX-License-Identifier: Apache-2.0
// Investor reaction around a disclosure, measured against the S&P/ASX 200.
// Interim: no Telegraph miner serves ASX price history yet (see GAPS), so this reads public daily closes and says so.
import { bounded } from "./io.js";

const cache = new Map();
async function closes(symbol, from) {
  const key = symbol + from;
  if (cache.has(key) && Date.now() - cache.get(key).at < 1800_000) return cache.get(key).value;
  const p1 = Math.floor(Date.parse(from + "T00:00:00Z") / 1000) - 21 * 86400;
  const p2 = Math.floor(Date.now() / 1000);
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?period1=${p1}&period2=${p2}&interval=1d`;
  const r = await fetch(url, {
    redirect: "error",
    signal: AbortSignal.timeout(8000),
    headers: { "user-agent": "Mozilla/5.0 TelegraphCascade", accept: "application/json" },
  });
  if (!r.ok) throw Error(`HTTP ${r.status}`);
  const d = JSON.parse(await bounded(r.body, 400_000))?.chart?.result?.[0];
  const ts = d?.timestamp || [];
  const c = d?.indicators?.quote?.[0]?.close || [];
  // Yahoo stamps ASX sessions at the open, 10:00 Sydney time (UTC+11 in summer), so the UTC date is the session day.
  const rows = ts
    .map((t, i) => ({ date: new Date((t + 11 * 3600) * 1000).toISOString().slice(0, 10), close: c[i] }))
    .filter((x) => Number.isFinite(x.close));
  const value = { rows, url: url.replace(/period1=\d+&period2=\d+/, "range=custom") };
  cache.set(key, { at: Date.now(), value });
  return value;
}

const pct = (a, b) => Number(((a / b - 1) * 100).toFixed(2));

/** Price change from the last close before `eventDate` to the latest close, less the index change. */
export async function eventStudy(code, eventDate, { asOf = null } = {}) {
  const started = Date.now();
  const source = {
    capability: "ASX price history",
    transport: "public-data",
    routedThroughTelegraph: false,
    provider: "Yahoo Finance daily closes (interim, see builder request)",
  };
  try {
    const [stock, index] = await Promise.all([closes(`${code}.AX`, eventDate), closes("^AXJO", eventDate)]);
    const cut = (rows) => rows.filter((r) => !asOf || r.date <= asOf);
    const s = cut(stock.rows),
      m = cut(index.rows);
    const before = s.filter((r) => r.date < eventDate).at(-1);
    const after = s.filter((r) => r.date >= eventDate);
    const mBefore = m.filter((r) => r.date <= (before?.date || "")).at(-1);
    const latest = after.at(-1),
      first = after[0];
    const mLatest = m.filter((r) => r.date <= (latest?.date || "")).at(-1);
    if (!before || !latest || !mBefore || !mLatest) throw Error("Not enough trading days");
    const stockPct = pct(latest.close, before.close);
    const marketPct = pct(mLatest.close, mBefore.close);
    return {
      ok: true,
      code,
      eventDate,
      base: before,
      firstSession: first ? { ...first, changePct: pct(first.close, before.close) } : null,
      latest,
      stockPct,
      marketPct,
      abnormalPct: Number((stockPct - marketPct).toFixed(2)),
      sessions: after.length,
      series: s.filter((r) => r.date >= before.date).map((r) => [r.date, Number(r.close.toFixed(3))]),
      indexSeries: m.filter((r) => r.date >= mBefore.date).map((r) => [r.date, Number(r.close.toFixed(2))]),
      method:
        "Close on the last session before the first notice to the latest close, minus the S&P/ASX 200 change over the same sessions. A price move shows correlation, not cause.",
      provenance: { ...source, url: stock.url, latencyMs: Date.now() - started, startedAt: new Date(started).toISOString() },
    };
  } catch (e) {
    return { ok: false, code, eventDate, error: String(e.message || e), provenance: { ...source, latencyMs: Date.now() - started } };
  }
}
