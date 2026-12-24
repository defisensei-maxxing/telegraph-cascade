// SPDX-License-Identifier: Apache-2.0
// Pure cascade functions shared by the browser and the API, so both show the same intelligence.

export const STATUS = {
  origin: { label: "Origin incident", rank: 0, tone: "origin" },
  confirmed: { label: "Confirmed by the organisation", rank: 1, tone: "confirmed" },
  reported: { label: "Reported in media, unverified", rank: 3, tone: "reported" },
  stated: { label: "Named in the company's own disclosure", rank: 2, tone: "stated" },
  estimated: { label: "Estimate by a named source", rank: 2, tone: "estimated" },
  documented: { label: "Documented dependency, effect unknown", rank: 4, tone: "documented" },
  observed: { label: "Observed in public DNS", rank: 5, tone: "observed" },
  conditional: { label: "Applies if conditions are met", rank: 6, tone: "conditional" },
  simulated: { label: "Simulation", rank: 7, tone: "simulated" },
  unaffected: { label: "Reported unaffected", rank: 8, tone: "unaffected" },
  unknown: { label: "Unknown", rank: 9, tone: "unknown" },
};
export const KINDS = {
  dependency: "Supply chain",
  demand: "Demand and revenue",
  effect: "Reported effect",
  infrastructure: "Shared infrastructure",
  obligation: "Regulatory",
  market: "Investor reaction",
  lead: "Media lead",
  outage: "Simulated outage",
};
export const strongest = (a, b) => ((STATUS[a]?.rank ?? 9) <= (STATUS[b]?.rank ?? 9) ? a : b);

/** Only what was published by `date` (YYYY-MM-DD). Links documented before the incident appear from its start. */
export function projectAsOf(graph, date) {
  if (!date) return graph;
  const keepNode = new Set(graph.nodes.filter((n) => n.depth === 0 || (n.firstSeen && n.firstSeen <= date)).map((n) => n.id));
  const links = graph.links.filter((l) => l.firstSeen && l.firstSeen <= date && keepNode.has(l.from) && keepNode.has(l.to));
  const linked = new Set(links.flatMap((l) => [l.from, l.to]));
  const nodes = graph.nodes
    .filter((n) => n.depth === 0 || (keepNode.has(n.id) && linked.has(n.id)))
    .map((n) => {
      const timeline = (n.timeline || []).filter((t) => t.at <= date);
      const current = timeline.at(-1);
      // Known by then through an earlier document, but nothing reported yet: a documented link, effect unknown.
      const fallback = n.kind === "organisation" ? "documented" : n.status;
      return {
        ...n,
        status: n.depth === 0 ? n.status : current?.status || fallback,
        money: (n.money || []).filter((m) => (m.publishedAt || "9999") <= date),
        market: n.market ? marketAsOf(n.market, date) : n.market,
        price: date < new Date().toISOString().slice(0, 10) ? null : n.price,
        open: [],
        timeline,
      };
    });
  const findings = graph.findings.filter((f) => f.publishedAt && f.publishedAt <= date);
  const depths = recomputeDepths(nodes, links);
  return {
    ...graph,
    asOf: date,
    nodes: nodes.map((n) => ({ ...n, depth: depths.get(n.id) ?? n.depth })),
    links,
    findings,
    questions: graph.questions.filter((q) => findings.some((f) => f.questionId === q.id)),
    stats: stats({ nodes, links, findings }),
  };
}

/** Investor reaction recomputed with only the closes available on `date`. */
export function marketAsOf(m, date) {
  const series = (m.series || []).filter((x) => x[0] <= date);
  const index = (m.indexSeries || []).filter((x) => x[0] <= date);
  if (series.length < 2 || index.length < 2) return { ...m, series, stockPct: 0, marketPct: 0, abnormalPct: 0, sessions: 0, latest: m.base, pending: true };
  const pct = (a, b) => Number(((a / b - 1) * 100).toFixed(2));
  const [base, last] = [series[0], series.at(-1)];
  const [ib, il] = [index[0], index.filter((x) => x[0] <= last[0]).at(-1) || index.at(-1)];
  const stockPct = pct(last[1], base[1]),
    marketPct = pct(il[1], ib[1]);
  return { ...m, series, indexSeries: index, latest: { date: last[0], close: last[1] }, stockPct, marketPct, abnormalPct: Number((stockPct - marketPct).toFixed(2)), sessions: series.length - 1 };
}

export function recomputeDepths(nodes, links) {
  const origin = nodes.find((n) => n.depth === 0);
  const depth = new Map(origin ? [[origin.id, 0]] : []);
  const out = new Map();
  for (const l of links) {
    if (!out.has(l.from)) out.set(l.from, []);
    if (!out.has(l.to)) out.set(l.to, []);
    out.get(l.from).push(l.to);
    out.get(l.to).push(l.from);
  }
  const queue = origin ? [origin.id] : [];
  while (queue.length) {
    const id = queue.shift();
    for (const next of out.get(id) || [])
      if (!depth.has(next)) {
        depth.set(next, depth.get(id) + 1);
        queue.push(next);
      }
  }
  return depth;
}

/** Shortest chain of links from the origin to a node, for "how does this reach me". */
export function pathTo(graph, target) {
  const origin = graph.nodes.find((n) => n.depth === 0)?.id;
  if (!origin || origin === target) return [];
  const prev = new Map([[origin, null]]);
  const queue = [origin];
  while (queue.length) {
    const id = queue.shift();
    for (const l of graph.links) {
      const next = l.from === id ? l.to : l.to === id ? l.from : null;
      if (next && !prev.has(next)) {
        prev.set(next, l);
        if (next === target) queue.length = 0;
        else queue.push(next);
      }
    }
  }
  if (!prev.has(target)) return null;
  const chain = [];
  for (let id = target; prev.get(id); ) {
    const l = prev.get(id);
    chain.unshift(l);
    id = l.from === id ? l.to : l.from;
  }
  return chain;
}

export function stats({ nodes, links, findings = [] }) {
  const count = (fn) => nodes.filter(fn).length;
  const money = nodes.flatMap((n) => n.money || []);
  return {
    nodes: nodes.length,
    links: links.length,
    organisations: count((n) => n.kind === "organisation"),
    sectors: count((n) => n.kind === "sector"),
    providers: count((n) => n.kind === "provider"),
    depth: Math.max(0, ...nodes.map((n) => n.depth || 0)),
    confirmed: count((n) => n.status === "confirmed"),
    estimated: count((n) => n.status === "estimated"),
    stated: count((n) => n.status === "stated"),
    reported: count((n) => n.status === "reported"),
    documented: count((n) => n.status === "documented"),
    observed: count((n) => n.status === "observed"),
    simulated: count((n) => n.status === "simulated"),
    quantified: money.length,
    findings: findings.length,
    regions: [...new Set(nodes.map((n) => n.place?.region).filter(Boolean))].sort(),
    industries: [...new Set(nodes.map((n) => n.industry).filter(Boolean))].length,
    countries: [...new Set(nodes.map((n) => n.place?.country).filter(Boolean))].length,
  };
}

/** What changed between two versions of the same cascade. */
export function diff(prev, next) {
  if (!prev) return { first: true, addedNodes: next.nodes.map((n) => n.id), statusChanges: [], addedLinks: [], newFindings: [] };
  const before = new Map(prev.nodes.map((n) => [n.id, n]));
  const after = new Map(next.nodes.map((n) => [n.id, n]));
  const links = new Set(prev.links.map((l) => l.id));
  const seen = new Set(prev.findings.map((f) => f.key));
  return {
    first: false,
    from: prev.version,
    to: next.version,
    addedNodes: [...after.keys()].filter((id) => !before.has(id)),
    removedNodes: [...before.keys()].filter((id) => !after.has(id)),
    statusChanges: [...after.values()]
      .filter((n) => before.has(n.id) && before.get(n.id).status !== n.status)
      .map((n) => ({ id: n.id, name: n.name, from: before.get(n.id).status, to: n.status })),
    addedLinks: next.links.filter((l) => !links.has(l.id)).map((l) => l.id),
    newFindings: next.findings.filter((f) => !seen.has(f.key)).map((f) => ({ id: f.id, statement: f.statement, status: f.status })),
  };
}

export const isMaterial = (d) =>
  !!d && (d.first || d.addedNodes.length || d.statusChanges.length || d.newFindings.some((f) => f.status !== "reported"));

export const audM = (v) =>
  v == null ? "Not quantified" : v >= 1000 ? `$${(v / 1000).toFixed(v >= 10000 ? 0 : 1)}B` : `$${v >= 100 ? Math.round(v) : Number(v.toFixed(1))}M`;
export const range = (m) => (m.low === m.high ? audM(m.low) : `${audM(m.low)} to ${audM(m.high)}`);
