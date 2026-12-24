// SPDX-License-Identifier: Apache-2.0
// My Footprint: how consequences could reach an organisation that has no relationship with the original incident.
// Three routes, each with its evidence: a named supplier or customer appears in a cascade; the organisation's domain
// shares a provider with organisations in a cascade (public DNS, through Telegraph); or it operates in a region or
// industry that a cascade's evidence names. A route is exposure to investigate, never a finding of compromise.
import { ask } from "./telegraph.js";
import { MINERS, readInfrastructure, keyOf } from "./capabilities.js";
import { listed } from "./entities.js";
import { loadCascades } from "./detonate.js";
import { pathTo } from "../../public/core.js";

const plain = (s) =>
  String(s || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
const DOMAIN = /^(?=.{4,120}$)([a-z0-9-]+\.)+[a-z]{2,}$/i;

export async function footprint({ orgName = "", domain = "", suppliers = [], customers = [], states = [], industries = [], env = process.env } = {}) {
  const cascades = loadCascades();
  const names = [...suppliers, ...customers].filter((x) => typeof x === "string").map((x) => x.trim().slice(0, 80)).filter(Boolean).slice(0, 20);
  const routes = [];
  const calls = [];
  const self = { id: "you", name: String(orgName || "Your organisation").slice(0, 80), domain: DOMAIN.test(domain) ? domain.toLowerCase() : null };

  for (const g of cascades) {
    // 1. Named counterparties that appear in the cascade.
    for (const name of names) {
      const asx = listed(name);
      const hit = g.nodes.find((n) => n.kind !== "provider" && (plain(n.name) === plain(name) || (asx && n.ticker === asx.code) || n.id === keyOf(name)));
      if (!hit) continue;
      const chain = pathTo(g, hit.id);
      routes.push({
        incidentId: g.incidentId,
        origin: g.seed.name,
        via: hit.id,
        viaName: hit.name,
        route: suppliers.includes(name) ? "supplier" : "customer",
        status: hit.status,
        depth: (hit.depth ?? 0) + 1,
        chain: (chain || []).map((l) => ({ from: l.from, to: l.to, relation: l.relation, status: l.status })),
        statement: `${hit.name}, which you named as a ${suppliers.includes(name) ? "supplier" : "customer"}, is ${hit.depth === 0 ? "the origin" : `${hit.depth} step(s) from the origin`} of the ${g.seed.name} cascade (${hit.status}).`,
      });
    }
  }
  // 2. Shared providers in public DNS: your domain next to the cascades' organisations.
  if (self.domain) {
    const peers = [];
    for (const g of cascades)
      for (const n of g.nodes)
        if (n.kind === "organisation" && n.domain && n.depth != null && n.depth <= 1 && !peers.some((p) => p.domain === n.domain))
          peers.push({ domain: n.domain, node: n, incidentId: g.incidentId, origin: g.seed.name });
    const picked = peers.slice(0, 10);
    const batches = [picked.slice(0, 5), picked.slice(5, 10)].filter((b) => b.length);
    const results = await Promise.all(
      batches.map((b) =>
        ask(MINERS.dependencies, { domains: [self.domain, ...b.map((x) => x.domain)].join(",") }, { question: `Which providers does ${self.domain} share with ${b.map((x) => x.domain).join(", ")}?`, env }),
      ),
    );
    for (const r of results) {
      calls.push(r.provenance);
      if (!r.ok) continue;
      const inf = readInfrastructure(r.data);
      const mine = new Set(inf.usage.filter((u) => u.domain === self.domain && u.strength === "in use now").map((u) => u.provider));
      self.providers = [...new Set([...(self.providers || []), ...mine])];
      for (const u of inf.usage.filter((x) => x.domain !== self.domain && x.strength === "in use now" && mine.has(x.provider))) {
        const peer = picked.find((p) => p.domain === u.domain);
        if (!peer) continue;
        routes.push({
          incidentId: peer.incidentId,
          origin: peer.origin,
          via: peer.node.id,
          viaName: peer.node.name,
          route: "shared provider",
          provider: u.provider,
          status: "observed",
          depth: (peer.node.depth ?? 0) + 2,
          statement: `You and ${peer.node.name} (${peer.node.depth === 0 ? "origin" : "step " + peer.node.depth}) both use ${u.provider} for ${u.services.join(", ")}. A shared provider is exposure, not evidence of a common attack.`,
          callId: r.provenance.id,
        });
      }
    }
  }
  // 3. Regions and industries named by a cascade's evidence.
  const wantedStates = new Set(states.map((s) => String(s).toUpperCase()));
  const wantedInd = new Set(industries.map((s) => plain(s)));
  for (const g of cascades) {
    const regions = new Set(g.findings.filter((f) => f.kind === "geography").flatMap((f) => f.regions || []));
    const overlap = [...wantedStates].filter((s) => regions.has(s) || (s === "QLD" && regions.has("SEQ")));
    if (overlap.length)
      routes.push({ incidentId: g.incidentId, origin: g.seed.name, route: "region", status: "confirmed", depth: 1, regions: overlap, statement: `${g.seed.name} named ${overlap.join(", ")} among affected areas in its own notices.` });
    const inds = [...new Set(g.nodes.filter((n) => n.industry && n.depth != null).map((n) => n.industry))].filter((i) => wantedInd.has(plain(i)));
    if (inds.length)
      routes.push({ incidentId: g.incidentId, origin: g.seed.name, route: "industry", status: "documented", depth: 2, industries: inds, statement: `Organisations in ${inds.join(", ")} appear in the ${g.seed.name} cascade.` });
  }
  const rank = { supplier: 0, customer: 0, "shared provider": 1, region: 2, industry: 3 };
  routes.sort((a, b) => rank[a.route] - rank[b.route] || a.depth - b.depth);
  return {
    self,
    routes,
    direct: routes.filter((r) => ["supplier", "customer"].includes(r.route)).length,
    indirect: routes.filter((r) => !["supplier", "customer"].includes(r.route)).length,
    calls,
    note: "Routes show possible exposure with the evidence for each step. They do not show that you are affected.",
  };
}
