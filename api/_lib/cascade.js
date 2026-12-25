// SPDX-License-Identifier: Apache-2.0
// Autonomous cascade investigation. Starting from one incident, Cascade asks specialist Telegraph miners questions,
// turns their answers into dated, sourced findings, and generates the next questions from what it found:
// newly named organisations, listed companies, quoted figures and shared providers. It continues until no new
// question remains or a limit is reached. Every node, link and amount carries its evidence and the call that found it.
import { createHash } from "node:crypto";
import { ask } from "./telegraph.js";
import {
  MINERS,
  GAPS,
  keyOf,
  readDependencies,
  readAftermath,
  readInfrastructure,
  readSpending,
  readDisclosures,
  readPrice,
  readHeadlines,
  readObligations,
  amountOf,
  relevantSentences,
} from "./capabilities.js";
import { eventStudy } from "./markets.js";
import { listed, mentions, mentions as mentionsOf, company } from "./entities.js";
import { read } from "./io.js";
import { placeOf, domainOf } from "./places.js";
import { INCIDENTS } from "./records.js";
import { STATUS, stats, strongest, recomputeDepths } from "../../public/core.js";

const hash = (v) => createHash("sha256").update(JSON.stringify(v)).digest("hex");
const clean = (s) => String(s || "").replace(/\s+/g, " ").trim();
const plain = (s) =>
  clean(s)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

// How each tracked incident starts. Anything else (a discovered incident) supplies the same fields.
export const SEEDS = {
  "au-woolworths-dc": {
    name: "Woolworths Group",
    asx: "WOW",
    domain: "woolworths.com.au",
    rewind: "woolworths-2026-12",
    consumer: true,
    sector: "Supermarkets",
  },
  "au-yotpo-retail": { name: "Yotpo", domain: "yotpo.com", rewind: "yotpo-2026-12", spending: true, sector: "E-commerce software" },
  "au-bazaarvoice-retail": {
    name: "Bazaarvoice",
    domain: "bazaarvoice.com",
    rewind: "bazaarvoice-2026-11",
    citedShopsOnly: true,
    sector: "E-commerce software",
  },
  "au-auspost-edi": { name: "Australia Post", domain: "auspost.com.au", consumer: true, sector: "Postal and logistics" },
  "au-home-affairs": { name: "Department of Home Affairs", domain: "homeaffairs.gov.au", sector: "Federal government" },
  "au-bunnings-trade": { name: "Bunnings", asx: "WES", domain: "bunnings.com.au", consumer: true, sector: "Hardware retail" },
  "au-nab-settlement": { name: "NAB", asx: "NAB", domain: "nab.com.au", consumer: true, sector: "Banking" },
};

export function seedFor(incident) {
  const s = SEEDS[incident.id] || incident.seed || {};
  return {
    id: incident.id,
    name: s.name || incident.organisation,
    display: incident.organisation,
    asx: s.asx ?? incident.asxTicker ?? null,
    domain: s.domain || null,
    rewind: s.rewind || null,
    consumer: !!s.consumer,
    spending: !!s.spending,
    citedShopsOnly: !!s.citedShopsOnly,
    sector: s.sector || incident.sector,
    start: incident.reportedAt,
    title: incident.title,
    summary: incident.summary,
    services: incident.servicesAffected || [],
    timeline: incident.replaySteps || [],
    regions: incident.affectedStates || [],
    regionStep: (incident.replaySteps || []).filter((x) => x.regions?.length).at(-1) || null,
    discovered: !!incident.discovered,
  };
}

export const DEFAULT_LIMITS = { maxCalls: 90, maxDepth: 6, concurrency: 5, budgetMs: 70_000, placeLookups: 24 };
// The shared-infrastructure pass runs after the question queue drains. Its calls and a few seconds are held back, so a
// long chain of filings checks defers its own questions instead of crowding out the providers layer.
const INFRA_CALLS = 2;
const INFRA_MS = 8_000;
const RELEVANT = /cyber|security incident|data (breach|security)|breach|outage|disrupt|supply|guidance|trading halt|third party|incident|earnings|impact/i;
const REGULATORS = [
  [/critical infrastructure|ASD|Australian Cyber Security Centre/i, "Australian Signals Directorate", "reg:asd"],
  [/OAIC|data breach/i, "Office of the Australian Information Commissioner", "reg:oaic"],
  [/APRA/i, "Australian Prudential Regulation Authority", "reg:apra"],
  [/ASIC/i, "Australian Securities and Investments Commission", "reg:asic"],
];

class Investigation {
  constructor(seed, { limits = {}, onEvent = () => {}, env = process.env } = {}) {
    this.seed = seed;
    this.limits = { ...DEFAULT_LIMITS, ...limits };
    this.onEvent = onEvent;
    this.env = env;
    this.nodes = new Map();
    this.links = new Map();
    this.findings = [];
    this.questions = [];
    this.calls = [];
    this.queue = [];
    this.asked = new Set();
    this.started = Date.now();
    this.callCount = 0;
    this.placeCount = 0;
    this.origin = keyOf(seed.name);
  }
  emit(type, data) {
    try {
      this.onEvent({ type, at: new Date().toISOString(), ...data });
    } catch {}
  }
  outOfTime(reserveMs = 0) {
    return Date.now() - this.started > this.limits.budgetMs - reserveMs;
  }

  node(n) {
    const prev = this.nodes.get(n.id);
    const firstSeen = [prev?.firstSeen, n.firstSeen].filter(Boolean).sort()[0] || null;
    const merged = prev
      ? {
          ...prev,
          ...Object.fromEntries(Object.entries(n).filter(([, v]) => v != null)),
          status: strongest(prev.status, n.status || prev.status),
          firstSeen,
          timeline: [...(prev.timeline || []), ...(n.timeline || [])],
          money: [...(prev.money || []), ...(n.money || [])],
          tags: [...new Set([...(prev.tags || []), ...(n.tags || [])])],
          open: [...new Set([...(prev.open || []), ...(n.open || [])])],
          questionIds: [...new Set([...(prev.questionIds || []), ...(n.questionIds || [])])],
        }
      : {
          kind: "organisation",
          status: "unknown",
          timeline: [],
          money: [],
          tags: [],
          open: [],
          questionIds: [],
          ...n,
          firstSeen,
        };
    merged.timeline = dedupeBy(merged.timeline, (t) => t.at + t.status + (t.findingId || "")).sort((a, b) =>
      a.at.localeCompare(b.at),
    );
    merged.money = mergeMoney(merged.money);
    this.nodes.set(n.id, merged);
    if (!prev) this.emit("node", { node: merged });
    else if (prev.status !== merged.status) this.emit("node-update", { node: merged, from: prev.status });
    return merged;
  }
  link(l) {
    const id = "l_" + hash([l.from, l.to, l.kind]).slice(0, 12);
    const prev = this.links.get(id);
    const merged = prev
      ? {
          ...prev,
          status: strongest(prev.status, l.status),
          firstSeen: [prev.firstSeen, l.firstSeen].filter(Boolean).sort()[0] || null,
          evidence: dedupeBy([...(prev.evidence || []), ...(l.evidence || [])], (e) => (e.url || "") + (e.quote || "")),
          findingIds: [...new Set([...(prev.findingIds || []), ...(l.findingIds || [])])],
          money: l.money || prev.money || null,
          relation: prev.relation || l.relation,
          direction: prev.direction || l.direction,
        }
      : { id, evidence: [], findingIds: [], ...l };
    this.links.set(id, merged);
    if (!prev) this.emit("link", { link: merged });
    return merged;
  }
  finding(f) {
    const key = hash([f.subject, f.object, f.kind, f.statement]).slice(0, 16);
    const existing = this.findings.find((x) => x.key === key);
    if (existing) return existing;
    const finding = { id: "f" + (this.findings.length + 1), key, evidence: [], ...f };
    this.findings.push(finding);
    this.emit("finding", { finding });
    return finding;
  }
  question(q) {
    const dedupe = hash([q.capability, q.payload]);
    if (this.asked.has(dedupe)) return null;
    this.asked.add(dedupe);
    const question = {
      id: "q" + this.questions.length,
      status: "queued",
      generatedFrom: q.parent || null,
      ...q,
    };
    this.questions.push(question);
    this.queue.push(question);
    if (q.about) this.nodes.get(q.about)?.questionIds.push(question.id);
    this.emit("question", { question });
    return question;
  }

  async call(capability, payload, question) {
    const infra = question?.capability === "infrastructure";
    if (this.callCount >= this.limits.maxCalls - (infra ? 0 : INFRA_CALLS) || this.outOfTime(infra ? 0 : INFRA_MS)) {
      question.deferred = true;
      return { ok: false, skipped: "limit", provenance: { error: "Deferred: this run's call limit was reached" } };
    }
    this.callCount++;
    const miner = MINERS[capability];
    const r = await ask(miner, payload, { question: question.text, env: this.env });
    this.calls.push(r.provenance);
    question.callIds = [...(question.callIds || []), r.provenance.id];
    this.emit("call", { call: r.provenance, questionId: question.id });
    return r;
  }

  async place(id, name, opts) {
    const n = this.nodes.get(id);
    if (!n || n.place !== undefined) return;
    if (this.placeCount >= this.limits.placeLookups) opts = { ...opts, offline: true };
    else this.placeCount++;
    const p = await placeOf(name, opts);
    const place = p
      ? {
          city: p.city,
          country: p.country,
          lat: p.lat,
          lon: p.lon,
          region: p.country === "Australia" ? stateOf(p.lat, p.lon) : null,
          source: p.source,
          basis: "Headquarters (Wikidata P159)",
        }
      : null;
    // Re-read after the lookup: other answers may have updated this node meanwhile.
    const now = this.nodes.get(id);
    const updated = { ...now, place, domain: now.domain || domainOf(p), description: now.description || p?.description || null };
    this.nodes.set(id, updated);
    this.emit("node-update", { node: updated, from: now.status });
  }

  async run() {
    const s = this.seed;
    this.emit("start", { seed: s, limits: this.limits });
    this.node({
      id: this.origin,
      name: s.display,
      kind: "organisation",
      status: "origin",
      depth: 0,
      firstSeen: s.start,
      domain: s.domain,
      ticker: s.asx,
      sector: s.sector,
      industry: listed(s.name)?.industry || s.sector,
      marketCap: listed(s.name)?.cap,
      tags: ["origin"],
      timeline: s.timeline.map((t) => ({ at: t.at, status: "origin", note: t.delta, source: t.source })),
    });
    const record = {
      id: "q0",
      capability: "record",
      status: "answered",
      text: `What has ${s.display} published about the incident, and when?`,
      reason: "Every investigation starts from the organisation's own dated notices.",
      answer: `${s.timeline.length} dated notices in the case record. The notice monitor re-reads them with extraction miners (Signal stream).`,
      about: this.origin,
      depth: 0,
    };
    this.questions.push(record);
    for (const t of s.timeline)
      this.finding({
        kind: "effect",
        subject: this.origin,
        statement: `${t.delta}: ${t.known}`,
        status: "confirmed",
        publishedAt: t.at,
        evidence: [{ url: t.source.url, publisher: t.source.label, publishedAt: t.at, sourceType: "official notice" }],
        questionId: record.id,
        verification: { method: "Publisher notice in the case record", result: "Dated official statement" },
      });
    // State breakdowns in the case record (dated bulletins), one finding per bulletin so replay can step through them.
    for (const step of s.timeline.filter((x) => x.regions?.length))
      this.finding({
        kind: "geography",
        subject: this.origin,
        statement: `${s.display} reported stock gaps in ${step.regions.join(", ")} (${step.at}).`,
        status: "confirmed",
        publishedAt: step.at,
        regions: step.regions,
        evidence: [{ url: step.source.url, publisher: step.source.label, publishedAt: step.at, sourceType: "official notice" }],
        questionId: "q0",
        verification: { method: "State-by-state bulletin in the case record", result: "Dated official statement" },
      });
    await this.place(this.origin, s.name, { hint: "AU" });

    const why = `${s.display} reported a cyber incident (${s.start}).`;
    this.question({
      capability: "dependencies",
      text: `Which organisations does ${s.name} buy from or supply, according to public documents?`,
      payload: { organisation: s.name, depth: 3 },
      about: this.origin,
      depth: 0,
      reason: why,
    });
    if (s.rewind)
      this.question({
        capability: "aftermath",
        text: `What did organisations linked to ${s.name} report after the incident?`,
        payload: { incident: s.rewind },
        about: this.origin,
        depth: 0,
        reason: why,
      });
    if (s.consumer || s.spending)
      this.question({
        capability: "spending",
        text: `Where did customer spending go after the ${s.name} cyber incident?`,
        payload: { question: `Where did customer spending go after the ${s.name.replace(/ Group$/, "")} cyber incident?` },
        about: this.origin,
        depth: 0,
        reason: s.consumer
          ? `${s.display} sells to consumers. Displaced demand may move to other businesses.`
          : `${s.display}'s client shops sell to consumers. Displaced demand may move to other businesses.`,
      });
    if (s.asx) {
      this.marketQuestions(this.origin, s.asx, s.display, 0, why);
      this.question({
        capability: "disclosures",
        text: `What has ${s.display} told the ASX since ${s.start}?`,
        payload: { entity: s.asx, period: `since ${s.start}` },
        about: this.origin,
        depth: 0,
        reason: "The organisation's own market disclosures quantify confirmed effects.",
      });
    }
    this.question({
      capability: "news",
      text: `Which organisations do news reports connect to the ${s.display} incident?`,
      payload: { query: `${s.name.replace(/ Group$/, "")} cyber incident` },
      about: this.origin,
      depth: 0,
      reason: "Coverage can name affected organisations before they disclose. Each name is checked against a primary source.",
    });
    this.question({
      capability: "headlines",
      text: `What are Australian outlets reporting about ${s.display} and the incident now?`,
      payload: { topic: `${s.name.replace(/ Group$/, "")} cyber`.slice(0, 120) },
      about: this.origin,
      depth: 0,
      reason: "Media coverage can name affected organisations before they disclose.",
    });

    this.question({
      capability: "obligations",
      text: `Which Australian regulator reports may ${s.display} owe for this incident?`,
      payload: { question: `${s.name} reported a cyber incident on ${s.start}. Which regulator reports may be due?` },
      about: this.origin,
      depth: 0,
      reason: "Reporting duties follow from who was hit and what happened. Each one names the fact still needed to confirm it.",
    });

    const running = new Set();
    while ((this.queue.length || running.size) && !this.outOfTime(INFRA_MS)) {
      while (this.queue.length && running.size < this.limits.concurrency) {
        const q = this.queue.shift();
        const job = this.handle(q).finally(() => running.delete(job));
        running.add(job);
      }
      if (running.size) await Promise.race(running);
    }
    await Promise.allSettled(running);
    for (const q of this.queue) q.status = "deferred";
    for (const q of this.questions.filter((q) => q.status === "queued")) q.status = "deferred";
    await this.infrastructurePass();
    return this.result();
  }

  marketQuestions(id, code, name, depth, reason) {
    this.question({
      capability: "market",
      text: `How did ${code} shares move after ${this.seed.start}, relative to the S&P/ASX 200?`,
      payload: { code, from: this.seed.start },
      about: id,
      depth,
      reason,
    });
    this.question({
      capability: "price",
      text: `What is the current ${code} share price on the ASX?`,
      payload: { ticker: code },
      about: id,
      depth,
      reason: `Cross-check the latest ${code} close with an independent price miner.`,
    });
  }

  async handle(q) {
    q.status = "running";
    q.startedAt = new Date().toISOString();
    this.emit("question-start", { question: q });
    try {
      const done = await this[q.capability](q);
      q.status = q.deferred ? "deferred" : done?.status || "answered";
      q.answer = q.deferred ? "Deferred to the next run (call limit)" : done?.answer || null;
    } catch (e) {
      q.status = "failed";
      q.answer = String(e?.message || e).slice(0, 200);
    }
    q.finishedAt = new Date().toISOString();
    this.emit("question-done", { question: q });
  }

  // 1. Documented supplier and customer links (Osuwon Footing).
  async dependencies(q) {
    const r = await this.call("dependencies", q.payload, q);
    if (r.skipped) return { status: "deferred", answer: "Call limit reached" };
    if (!r.ok) return { status: "failed", answer: r.provenance.error };
    const d = readDependencies(r.data, q.about);
    if (!d.known || !d.links.length) {
      const n = this.nodes.get(q.about);
      if (n) this.node({ id: n.id, open: [`No documented supplier or customer links for ${n.name} yet.`] });
      return { status: "unanswerable", answer: d.reason || "Not in the dependency dataset" };
    }
    const fresh = [];
    for (const n of d.nodes) {
      if (n.id === this.origin || this.nodes.has(n.id)) continue;
      const firstSeen = d.links.find((l) => l.from === n.id || l.to === n.id)?.evidence[0]?.publishedAt;
      this.node({ ...n, status: "documented", firstSeen, timeline: firstSeen ? [{ at: firstSeen, status: "documented" }] : [] });
      fresh.push(n);
    }
    for (const l of d.links) {
      // Consequences travel away from the origin: from the side nearer the incident to the side further away.
      const towards = l.direction === "downstream" ? [l.from, l.to] : [l.to, l.from];
      const f = this.finding({
        kind: "dependency",
        subject: l.from,
        object: l.to,
        statement: `${this.nodes.get(l.from)?.name} ${l.relation} to ${this.nodes.get(l.to)?.name}${l.service ? ` (${l.service})` : ""}.`,
        status: "documented",
        publishedAt: l.evidence[0]?.publishedAt,
        evidence: l.evidence,
        effect: l.effect,
        openQuestion: l.openQuestion,
        questionId: q.id,
        callId: r.provenance.id,
        verification: {
          method: "Quoted public document",
          result: `Quote from a ${l.evidence[0]?.sourceType || "document"} dated ${l.evidence[0]?.publishedAt || "unknown"}`,
        },
      });
      this.link({
        from: towards[0],
        to: towards[1],
        kind: "dependency",
        relation: `${this.nodes.get(l.from)?.name} ${l.relation} to ${this.nodes.get(l.to)?.name}`,
        status: "documented",
        effect: "unknown",
        firstSeen: l.evidence[0]?.publishedAt,
        evidence: l.evidence,
        findingIds: [f.id],
        direction: l.direction,
      });
      if (l.openQuestion && !this.questions.some((x) => x.text === l.openQuestion))
        this.questions.push({
          id: "q" + this.questions.length,
          status: "open",
          capability: "unassigned",
          text: l.openQuestion,
          about: towards[1],
          generatedFrom: f.id,
          reason: "Each documented link raises what the other side loses and whether it has an alternative.",
          answer: "No miner answers this yet. See builder requests.",
        });
    }
    await Promise.all(fresh.map((n) => this.place(n.id, n.name, { lei: n.lei })));
    const linked = d.nodes.filter((n) => n.id !== this.origin).map((n) => this.nodes.get(n.id)).filter(Boolean);
    for (const n of linked) {
      const depth = this.depthOf(n.id);
      const asx = listed(n.name);
      if (asx) this.node({ id: n.id, ticker: n.ticker || asx.code, industry: asx.industry, marketCap: asx.cap });
      if (depth <= 3)
        this.question({
          capability: "disclosures",
          text: `Has ${n.name} told the ASX anything since ${this.seed.start}?`,
          payload: { entity: asx?.code || n.name, period: `since ${this.seed.start}` },
          about: n.id,
          depth,
          parent: q.id,
          reason: `${n.name} is linked to ${this.seed.display} by a documented relationship.`,
        });
    }
    // Osuwon follows at most three steps. Continue from the far end of each chain.
    for (const f of d.frontier.filter((x) => x.order >= 3)) {
      const id = keyOf(f.name);
      if (this.depthOf(id) < this.limits.maxDepth)
        this.question({
          capability: "dependencies",
          text: `Which organisations does ${f.name} buy from or supply?`,
          payload: { organisation: f.name, depth: 3 },
          about: id,
          depth: this.depthOf(id),
          parent: q.id,
          reason: `${f.name} is three documented steps from ${this.seed.display}. Check for further links.`,
        });
    }
    return { answer: `${d.links.length} documented links, ${fresh.length} new organisations` };
  }

  // 2. What linked organisations later reported, and shops confirmed after a supplier breach (Osuwon rewind).
  async aftermath(q) {
    const r = await this.call("dependencies", q.payload, q);
    if (!r.ok) return { status: "failed", answer: r.provenance.error };
    const a = readAftermath(r.data);
    // A case can hold the miner's shop list to its own record: only shops whose notice it cites, from the date it
    // cites. The miner's note counts later confirmations, so it takes the date of the latest of them.
    if (this.seed.citedShopsOnly) {
      const cited = new Map(this.seed.timeline.map((t) => [t.source.url, t.source.at]));
      a.shops = a.shops
        .filter((s) => cited.has(s.confirmed?.url))
        .map((s) => ({ ...s, confirmed: { ...s.confirmed, publishedAt: cited.get(s.confirmed.url) } }));
      if (a.meta) a.meta.asOf = a.shops.map((s) => s.confirmed.publishedAt).sort().at(-1) || null;
    }
    let reported = 0;
    for (const c of a.consequences) {
      const id = keyOf(c.organisation);
      if (!c.reported) {
        if (this.nodes.has(id)) this.node({ id, open: [`No later report found for ${c.organisation}.`] });
        continue;
      }
      reported++;
      const e = c.evidence[0] || {};
      // The organisation reporting its own effect confirms it was affected; an amount it calls an estimate stays one.
      const amount = c.evidence.map((x) => amountOf(x.quote)).find(Boolean);
      const status = "confirmed";
      const basis = c.evidence.some((x) => /estimat/i.test(x.quote || "")) ? "estimated" : "confirmed";
      const f = this.finding({
        kind: "effect",
        subject: id,
        object: this.origin,
        statement: `${c.organisation} reported ${c.reported} linked to the ${this.seed.display} incident.`,
        status,
        publishedAt: e.publishedAt,
        evidence: c.evidence,
        questionId: q.id,
        callId: r.provenance.id,
        verification: { method: "Company statement quoted by the dependency miner", result: "Pending independent read" },
      });
      this.node({
        id,
        name: c.organisation,
        status,
        firstSeen: c.link.publishedAt || e.publishedAt,
        timeline: [{ at: e.publishedAt, status, findingId: f.id, note: c.reported }],
        money: amount
          ? [{ ...amount, sign: -1, measure: c.measure || "financial impact", basis, estimatedBy: basis === "estimated" ? c.organisation : null, publishedAt: e.publishedAt, evidence: e, findingId: f.id }]
          : [],
      });
      const existing = [...this.links.values()].find((l) => l.kind === "dependency" && (l.to === id || l.from === id));
      this.link({
        from: existing?.from || this.origin,
        to: existing?.to || id,
        kind: existing ? "dependency" : "effect",
        relation: existing?.relation || `${c.organisation} ${c.supplies}`,
        direction: existing?.direction || (c.direction === "relies_on_it" ? "downstream" : "upstream"),
        status,
        firstSeen: e.publishedAt,
        evidence: c.evidence,
        findingIds: [f.id],
      });
      const asx = listed(c.organisation);
      if (asx) {
        this.node({ id, ticker: asx.code, industry: asx.industry, marketCap: asx.cap });
        this.question({
          capability: "disclosures",
          text: `What has ${c.organisation} told the ASX since ${this.seed.start}?`,
          payload: { entity: asx.code, period: `since ${this.seed.start}` },
          about: id,
          depth: this.depthOf(id),
          parent: f.id,
          reason: `${c.organisation} reported ${c.reported}. Read its own notice for the figures.`,
        });
      }
      await this.place(id, c.organisation, { hint: "AU" });
      this.followAffected(id, c.organisation, { id: f.id }, `${c.organisation} reported an effect. Who relies on it in turn?`);
      if (e.url)
        this.question({
          capability: "extraction",
          text: `Does the ${c.organisation} statement of ${e.publishedAt} contain the quoted words?`,
          payload: { content: e.url, fields: "title, date" },
          about: id,
          depth: this.depthOf(id),
          parent: f.id,
          quote: e.quote,
          findingId: f.id,
          reason: "Verify the quote with a different miner reading the original document.",
        });
    }
    for (const shop of a.shops) {
      const id = keyOf(shop.shop.replace(/\.(com|co|net)(\.[a-z]{2})?$/i, ""));
      const own = /own notice/i.test(shop.confirmed?.publisher || "");
      const status = own ? "confirmed" : "reported";
      const name = shop.shop;
      const f = this.finding({
        kind: "effect",
        subject: id,
        object: this.origin,
        statement: `${name} ${own ? "notified customers about" : "was reported as affected by"} the ${this.seed.display} incident.`,
        status,
        publishedAt: shop.confirmed?.publishedAt,
        evidence: [shop.confirmed].filter(Boolean),
        seenBefore: shop.seenBefore,
        questionId: q.id,
        callId: r.provenance.id,
        verification: {
          method: shop.seenBefore ? "Supplier widget seen in a web crawl before the notice" : "Later notice only",
          result: shop.seenBefore ? `${shop.seenBefore.host} on ${shop.seenBefore.crawl}` : "No earlier trace",
        },
      });
      this.node({
        id,
        name,
        domain: name,
        kind: "organisation",
        status,
        firstSeen: shop.confirmed?.publishedAt,
        timeline: [{ at: shop.confirmed?.publishedAt, status, findingId: f.id }],
        tags: ["customer of " + this.seed.display],
      });
      this.link({
        from: this.origin,
        to: id,
        kind: "effect",
        relation: `${name} uses ${this.seed.display}`,
        direction: "downstream",
        status,
        firstSeen: shop.confirmed?.publishedAt,
        evidence: [shop.confirmed].filter(Boolean),
        findingIds: [f.id],
      });
    }
    if (a.meta)
      this.finding({
        kind: "method",
        subject: this.origin,
        statement: a.meta.reason,
        status: "documented",
        publishedAt: a.meta.asOf,
        questionId: q.id,
        callId: r.provenance.id,
        caveat: a.meta.label,
        verification: { method: "The dependency miner's note on how its records were collected", result: a.meta.scored ? "Scored by the miner" : "Not scored" },
      });
    return { answer: `${reported} reported effects, ${a.shops.length} confirmed customers` };
  }

  // 3. Independent read of a quoted document (ZK DocGraph).
  async extraction(q) {
    const r = await this.call("extraction", q.payload, q);
    const f = this.findings.find((x) => x.id === q.findingId);
    if (!r.ok || !f) {
      if (f) f.verification = { ...f.verification, result: "Source could not be read by the extraction miner", by: MINERS.extraction.slug };
      return { status: "failed", answer: r.provenance?.error || "No finding" };
    }
    const text = plain(r.data?.content);
    const words = plain(q.quote);
    const matched = !!(words && text.includes(words));
    f.verification = {
      method: `Independent read by ${MINERS.extraction.slug} (${r.data?.method || "extraction"})`,
      result: matched ? "Quote matched in source document" : text.length > 200 ? "Quote not found in the extracted text" : "Document text unavailable",
      matched,
      by: MINERS.extraction.slug,
      callId: r.provenance.id,
      retrievedAt: r.data?.as_of || null,
    };
    this.emit("verification", { findingId: f.id, verification: f.verification });
    return { answer: f.verification.result };
  }

  // 4. Where consumer spending moved (Spillway).
  async spending(q) {
    const r = await this.call("spending", q.payload, q);
    if (!r.ok) return { status: "failed", answer: r.provenance.error };
    const sp = readSpending(r.data);
    if (!sp || sp.status !== "evidence") {
      // No figure and no gainer published. The miner's own first sentence says so, with its cut-off date, and its
      // sourced statements (what was hit, what kept running) still go on the record.
      const lead = String(sp?.brief || "").split(/(?<=\.)\s/)[0];
      this.node({ id: this.origin, open: [lead || "Where customer spending moved: no checked record yet."] });
      if (sp) {
        this.spendingStatements(sp, q, r);
        this.spendingUnknowns(sp, q);
      }
      return { status: "unanswerable", answer: sp?.brief || "No record" };
    }
    for (const row of [...sp.confirmed, ...sp.estimated].filter((x) => x.linked && x.phase === "after")) {
      const isOrigin = plain(row.company).includes(plain(this.seed.name.replace(/ Group$/, "")));
      const id = isOrigin ? this.origin : keyOf(row.company);
      const f = this.finding({
        kind: "demand",
        subject: id,
        object: isOrigin ? null : this.origin,
        statement: `${row.company}: ${row.measure || "spending change"}${row.estimatedBy ? ` (estimate by ${row.estimatedBy})` : ""}.`,
        status: row.basis === "confirmed" ? "confirmed" : "estimated",
        publishedAt: row.evidence.publishedAt,
        evidence: [row.evidence],
        amount: row.amount,
        questionId: q.id,
        callId: r.provenance.id,
        verification: { method: "Checked record quoted by the spending miner", result: row.evidence.publisher || "Quoted source" },
      });
      if (row.amount)
        this.node({
          id,
          money: [
            {
              ...row.amount,
              sign: isOrigin ? -1 : 1,
              measure: row.measure,
              basis: row.basis,
              estimatedBy: row.estimatedBy,
              publishedAt: row.evidence.publishedAt,
              evidence: row.evidence,
              findingId: f.id,
            },
          ],
        });
      else if (isOrigin) this.node({ id, money: [{ low: null, high: null, sign: -1, measure: row.measure, basis: row.basis, estimatedBy: row.estimatedBy, publishedAt: row.evidence.publishedAt, evidence: row.evidence, findingId: f.id }] });
      if (row.evidence.url && row.evidence.quote && !/bleepingcomputer|abc\.net/i.test(""))
        this.question({
          capability: "extraction",
          text: `Does ${row.evidence.publisher || "the source"} contain the quoted figure for ${row.company}?`,
          payload: { content: row.evidence.url, fields: "title, date" },
          about: id,
          depth: isOrigin ? 0 : 1,
          parent: f.id,
          quote: row.evidence.quote,
          findingId: f.id,
          reason: "Verify the quoted figure with a different miner reading the original page.",
        });
    }
    for (const c of sp.competitors) {
      const names = c.name
        .replace(/\(([^)]*)\)/g, "")
        .split(/,| and /)
        .map((x) => x.trim())
        .filter(Boolean);
      const group = /\(([^)]*)\)/.exec(c.name)?.[1];
      for (const raw of names.length > 1 ? names : [c.name.replace(/\s*\(.*\)/, "")]) {
        const name = /independent grocers/i.test(raw) ? "Metcash" : raw;
        const id = keyOf(name);
        const est = sp.estimated.find((x) => c.evidence.includes(x.id) && x.amount && plain(x.company) === plain(c.name.replace(/\s*\(.*\)/, "")));
        const evidence = sp.estimated.filter((x) => c.evidence.includes(x.id)).map((x) => x.evidence);
        const published = evidence.map((e) => e.publishedAt).filter(Boolean).sort()[0];
        const f = this.finding({
          kind: "demand",
          subject: id,
          object: this.origin,
          statement: est
            ? `${name} may have absorbed displaced demand: ${est.measure} ${est.amount ? "≈ $" + est.amount.low + "M" : ""} (estimate by ${est.estimatedBy}).`
            : `${name} was named as a possible beneficiary${group && names.length > 1 ? ` (${group})` : ""}. No figure has been published.`,
          status: "estimated",
          publishedAt: published,
          evidence,
          questionId: q.id,
          callId: r.provenance.id,
          verification: { method: "Analyst or company estimate quoted by the spending miner", result: est ? "Figure published" : "Direction only" },
        });
        this.node({
          id,
          name,
          kind: "organisation",
          status: "estimated",
          firstSeen: published,
          ticker: c.ticker && names.length === 1 ? c.ticker : null,
          tags: ["possible beneficiary"],
          timeline: published ? [{ at: published, status: "estimated", findingId: f.id }] : [],
          money: est ? [{ ...est.amount, sign: 1, measure: est.measure, basis: "estimated", estimatedBy: est.estimatedBy, publishedAt: est.evidence.publishedAt, evidence: est.evidence, findingId: f.id }] : [],
          open: est ? [] : [`How much did ${name} gain? No published figure.`],
        });
        this.link({
          from: this.origin,
          to: id,
          kind: "demand",
          relation: `Displaced demand may move from ${this.seed.display} to ${name}`,
          status: "estimated",
          firstSeen: published,
          evidence,
          findingIds: [f.id],
          money: est?.amount || null,
        });
        const asx = listed(name);
        if (asx) this.node({ id, industry: asx.industry, marketCap: asx.cap });
        await this.place(id, name.replace(/\s*\(.*\)/, ""), { hint: "AU" });
        if (c.ticker && names.length === 1) this.marketQuestions(id, c.ticker, name, 1, `${name} is a listed company that may gain displaced demand.`);
        if (c.ticker && names.length === 1)
          this.question({
            capability: "disclosures",
            text: `Has ${name} told the ASX anything since ${this.seed.start}?`,
            payload: { entity: c.ticker, period: `since ${this.seed.start}` },
            about: id,
            depth: 1,
            parent: f.id,
            reason: `${name} may report the effect of displaced demand.`,
          });
      }
    }
    this.spendingStatements(sp, q, r);
    this.spendingUnknowns(sp, q);
    return { answer: `${sp.confirmed.length} confirmed and ${sp.estimated.length} estimated spending records` };
  }

  // Statements the spending miner quotes that are not spending figures: what was hit, what kept running and category
  // detail such as fresh produce or poultry. Each keeps its quote, link and date, and is drawn on the organisation it
  // names when that organisation is already on the map.
  spendingStatements(sp, q, r) {
    for (const row of sp.statements.filter((x) => x.linked && x.phase === "after" && x.evidence.url && x.evidence.quote)) {
      const isOrigin = plain(row.company).includes(plain(this.seed.name.replace(/ Group$/, "")));
      const id = isOrigin || !this.nodes.has(keyOf(row.company)) ? this.origin : keyOf(row.company);
      // Name the publisher when someone other than the organisation wrote the words.
      const pub = row.evidence.publisher || "";
      const by = pub && plain(pub).split(" ")[0] !== plain(row.company).split(" ")[0] ? ` (${pub})` : "";
      this.finding({
        kind: "effect",
        subject: id,
        statement: `${row.company}${row.topic ? ` (${row.topic})` : ""}: "${row.evidence.quote}"${by}`,
        status: "stated",
        publishedAt: row.evidence.publishedAt,
        evidence: [row.evidence],
        questionId: q.id,
        callId: r.provenance.id,
        verification: { method: "Statement quoted by the spending miner", result: row.evidence.publisher || "Quoted source" },
      });
    }
  }

  spendingUnknowns(sp, q) {
    for (const u of sp.unknown.filter((u) => !this.questions.some((x) => x.text === u)))
      this.questions.push({
        id: "q" + this.questions.length,
        status: "open",
        capability: "unassigned",
        text: u,
        about: this.origin,
        generatedFrom: q.id,
        reason: "Reported by the spending miner as unknown.",
        answer: "Unresolved until evidence is published.",
      });
  }

  // 5. ASX continuous disclosure for a company (AdversarialEval ASX announcements). Relevant notices are read in full.
  async disclosures(q) {
    const r = await this.call("disclosures", q.payload, q);
    if (!r.ok) return { status: "failed", answer: r.provenance.error };
    const d = readDisclosures(r.data);
    if (!d.listed) return { status: "unanswerable", answer: "Not ASX-listed or not found" };
    const info = company(d.code);
    if (this.nodes.has(q.about)) this.node({ id: q.about, ticker: this.nodes.get(q.about).ticker || d.code, industry: info?.industry });
    const originWords = plain(this.seed.name.replace(/ Group$/, ""));
    const isOrigin = q.about === this.origin;
    const hits = d.filings.filter((x) => RELEVANT.test(x.headline) || plain(x.headline).includes(originWords));
    for (const h of hits.slice(0, isOrigin ? 6 : 3)) {
      if (!h.url) continue;
      this.question({
        capability: "document",
        text: `What does ${d.company || d.code}'s ASX notice "${h.headline}" (${h.date}) say${isOrigin ? "" : ` about ${this.seed.display}`}?`,
        payload: { url: h.url },
        about: q.about,
        depth: q.depth,
        parent: q.id,
        notice: { ...h, code: d.code, company: d.company },
        lead: q.lead || null,
        reason: isOrigin ? "Primary-source figures for the origin." : "Check whether the notice links this company to the incident.",
      });
    }
    const cur = this.nodes.get(q.about);
    if (cur && !isOrigin && cur.ticker && this.depthOf(cur.id) <= 4)
      this.marketQuestions(cur.id, cur.ticker, cur.name, this.depthOf(cur.id), `${cur.name} is listed (${cur.ticker}). Measure the investor reaction.`);
    return { answer: `${d.filings.length} announcements, ${hits.length} to read` };
  }

  // 5b. Read an ASX notice (ZK DocGraph through Telegraph). A link is drawn only if the text names the origin.
  async document(q) {
    const n = q.notice;
    let pdf = q.payload.url;
    try {
      if (/displayAnnouncement\.do/.test(pdf)) {
        const page = await read(pdf, { headers: { "user-agent": "Mozilla/5.0 TelegraphCascade" } }, 200_000);
        pdf = page.match(/name="pdfURL" value="(https:\/\/announcements\.asx\.com\.au\/asxpdf\/[^"]+\.pdf)"/)?.[1] || pdf;
      }
    } catch {}
    const r = await this.call("extraction", { content: pdf, fields: "title, date" }, q);
    if (!r.ok) return { status: "failed", answer: r.provenance.error };
    const text = String(r.data?.content || "");
    if (text.length < 200 || /Access to this site/i.test(text.slice(0, 200))) return { status: "unanswerable", answer: "Document text unavailable" };
    const originNames = [this.seed.name, this.seed.display, this.seed.name.replace(/ Group$/, ""), this.seed.asx && `ASX: ${this.seed.asx}`].filter(Boolean);
    const isOrigin = q.about === this.origin;
    const sentences = relevantSentences(text, isOrigin ? ["million", "billion", "impact", "suppl", "restor", "records", "online"] : originNames);
    if (!sentences.length) {
      if (!isOrigin && this.nodes.has(q.about))
        this.node({ id: q.about, open: [`${n.company || n.code} notice of ${n.date} does not name ${this.seed.display}.`] });
      return { status: "answered", answer: isOrigin ? "No incident figures in this notice" : `Does not name ${this.seed.display}: not linked` };
    }
    // Once a notice names the origin, its figures about the disruption count too, even in sentences that do not repeat the name.
    if (!isOrigin)
      for (const x of relevantSentences(text, ["million", "billion"], 20))
        if (sentences.length < 6 && !sentences.includes(x) && IMPACT.test(x) && amountOf(x)) sentences.push(x);
    const evidence = sentences.map((quote) => ({
      quote,
      url: pdf,
      publisher: `${n.company || n.code} (ASX: ${n.code})`,
      publishedAt: n.date,
      sourceType: "ASX announcement",
    }));
    const amounts = sentences.map(amountOf).filter(Boolean);
    const id = isOrigin ? this.origin : q.about !== this.origin && this.nodes.has(q.about) ? q.about : keyOf(n.company || n.code);
    const name = this.nodes.get(id)?.name || titleCase(n.company || n.code);
    const f = this.finding({
      kind: "effect",
      subject: id,
      object: isOrigin ? null : this.origin,
      statement: isOrigin
        ? `${name} told the ASX on ${n.date}: ${sentences[0]}`
        : `${name} told the ASX on ${n.date} that the ${this.seed.display} incident affected it: ${sentences[0]}`,
      status: "confirmed",
      publishedAt: n.date,
      evidence,
      amount: amounts[0] || null,
      questionId: q.id,
      callId: r.provenance.id,
      verification: {
        method: `Full text of the ASX notice read by ${MINERS.extraction.slug} (${r.data?.method || "extraction"})`,
        result: isOrigin ? "Primary source" : `Notice names ${this.seed.display}`,
        matched: true,
        by: MINERS.extraction.slug,
        callId: r.provenance.id,
      },
    });
    const info = company(n.code);
    this.node({
      id,
      name,
      kind: "organisation",
      status: isOrigin ? "origin" : f.status,
      ticker: n.code,
      industry: info?.industry,
      marketCap: info?.cap,
      firstSeen: isOrigin ? undefined : n.date,
      timeline: [{ at: n.date, status: isOrigin ? "origin" : f.status, findingId: f.id, note: n.headline }],
      money: amounts.slice(0, 1).map((m) => ({
        ...m,
        sign: -1,
        measure: measureOf(sentences.find((x) => amountOf(x)) || ""),
        basis: /estimat/i.test(sentences.find((x) => amountOf(x)) || "") ? "estimated" : "confirmed",
        estimatedBy: /estimat/i.test(sentences.find((x) => amountOf(x)) || "") ? name : null,
        publishedAt: n.date,
        evidence: evidence.find((e) => amountOf(e.quote)),
        findingId: f.id,
      })),
    });
    if (!isOrigin) {
      const existing = [...this.links.values()].find((l) => (l.to === id || l.from === id) && l.kind === "dependency");
      this.link({
        from: existing?.from || this.origin,
        to: existing?.to || id,
        kind: existing ? "dependency" : "effect",
        relation: existing?.relation || `${name} reported effects of the ${this.seed.display} incident`,
        status: f.status,
        firstSeen: n.date,
        evidence,
        findingIds: [f.id],
      });
      await this.place(id, name, { hint: "AU" });
      if (!this.nodes.get(id).ticker && n.code) this.node({ id, ticker: n.code });
      this.followAffected(id, name, q, `${name} disclosed an effect. Who relies on ${name} in turn?`);
      if (this.depthOf(id) <= 4) this.marketQuestions(id, n.code, name, this.depthOf(id), `${name} disclosed an effect. Measure the investor reaction.`);
    }
    // Consequences the company itself names travel one step further. Once a notice names the origin, read all of it.
    const whole = relevantSentences(text, [""], 80);
    if (isOrigin) this.regions(whole, n, evidence, q, r);
    for (const sentence of [...new Set([...sentences, ...whole.filter((x) => DOWNSTREAM.some(([re]) => re.test(x)))])]) {
      for (const [re, label] of DOWNSTREAM) {
        const m = sentence.match(re);
        if (!m || !IMPACT.test(sentence) || CONTINUITY.test(sentence)) continue;
        const text = typeof label === "function" ? label(m) : label;
        const sid = `sector:${id.replace(/^org:/, "")}:${plain(text).replace(/ /g, "-")}`;
        const sf = this.finding({
          kind: "effect",
          subject: sid,
          object: id,
          statement: `${name} names ${text.toLowerCase()} among those affected: "${sentence}"`,
          status: "stated",
          publishedAt: n.date,
          evidence: [evidence.find((e) => e.quote === sentence)],
          questionId: q.id,
          callId: r.provenance.id,
          verification: { method: "Named in the company's own ASX notice", result: "Effect size not stated" },
        });
        this.node({
          id: sid,
          name: text,
          kind: "sector",
          status: "stated",
          firstSeen: n.date,
          industry: info?.industry,
          place: this.nodes.get(id)?.place ? { ...this.nodes.get(id).place, basis: `Grouped with ${name}` } : null,
          timeline: [{ at: n.date, status: "stated", findingId: sf.id }],
          open: [`How large is the effect on ${text.toLowerCase()}? ${name} did not quantify it.`],
        });
        this.link({ from: id, to: sid, kind: "effect", relation: `${name} → ${text}`, status: "stated", firstSeen: n.date, evidence: sf.evidence, findingIds: [sf.id] });
      }
    }
    // ASX companies named alongside the origin become leads, checked against their own disclosures.
    for (const c of mentions(sentences.join(" ")).filter((c) => c.code !== this.seed.asx && c.code !== n.code))
      this.lead(c, q, `${name}'s notice names ${titleCase(c.name)} in the same passage.`, n.date);
    return { answer: `${sentences.length} passages${amounts.length ? ", " + amounts.length + " figures" : ""}` };
  }

  // Regions the origin itself says were affected. Shading on the map comes only from statements like these.
  regions(sentences, n, evidence, q, r) {
    for (const sentence of sentences) {
      // Only the clause that states an effect counts: "open as normal, but monitoring the impact" names no affected area.
      const effect = sentence.split(/\bbut\b/i).some((c) => /gaps|challenged|shortage|disrupt|impact on|reduced|unavailable/i.test(c) && !/monitoring the impact|as normal/i.test(c));
      if (!effect) continue;
      const found = REGIONS.filter(([re]) => re.test(sentence)).map(([, code]) => code);
      if (!found.length) continue;
      this.finding({
        kind: "geography",
        subject: this.origin,
        statement: `${this.seed.display} named affected areas on ${n.date}: ${sentence}`,
        status: "confirmed",
        publishedAt: n.date,
        regions: [...new Set(found)],
        evidence: [{ quote: sentence, url: evidence[0]?.url, publisher: evidence[0]?.publisher, publishedAt: n.date, sourceType: "ASX announcement" }],
        questionId: q.id,
        callId: r.provenance.id,
        verification: { method: "Stated by the organisation in its ASX notice", result: "Primary source" },
      });
    }
  }

  // An organisation shown to be affected becomes a new starting point: who depends on it?
  followAffected(id, name, q, reason) {
    const depth = this.depthOf(id);
    if (depth >= this.limits.maxDepth) return;
    this.question({
      capability: "dependencies",
      text: `Which organisations does ${name} buy from or supply?`,
      payload: { organisation: name, depth: 2 },
      about: id,
      depth,
      parent: q.id,
      reason,
    });
  }

  lead(c, q, reason, date) {
    const id = keyOf(c.name);
    if (id === this.origin) return;
    const known = [...this.nodes.values()].find((x) => x.ticker === c.code);
    this.question({
      capability: "disclosures",
      text: `Has ${titleCase(c.name)} (ASX: ${c.code}) disclosed an effect from the ${this.seed.display} incident?`,
      payload: { entity: c.code, period: `since ${this.seed.start}` },
      about: known?.id || id,
      depth: (q.depth || 0) + 1,
      parent: q.id,
      lead: { code: c.code, name: c.name, date },
      reason,
    });
  }

  // 5c. News search (Countersign). Names found next to the origin are checked against ASX disclosures.
  async news(q) {
    const r = await this.call("news", q.payload, q);
    if (!r.ok) return { status: "failed", answer: r.provenance.error };
    const items = readHeadlines(r.data);
    let leads = 0;
    for (const h of items) {
      const text = `${h.title}. ${h.snippet || ""}`;
      const f = this.finding({
        kind: "lead",
        subject: this.origin,
        statement: h.title,
        status: "reported",
        publishedAt: (h.publishedAt || "").slice(0, 10) || null,
        evidence: [{ url: h.url, publisher: h.publisher, publishedAt: (h.publishedAt || "").slice(0, 10), sourceType: "news article", quote: h.snippet }],
        questionId: q.id,
        callId: r.provenance.id,
        verification: { method: "Article as published", result: "Not verified" },
      });
      for (const c of mentions(text).filter((c) => c.code !== this.seed.asx)) {
        leads++;
        this.lead(c, { ...q, id: f.id }, `${h.publisher || "A news report"} names ${titleCase(c.name)} in coverage of the incident.`, f.publishedAt);
      }
    }
    return { answer: `${items.length} articles, ${leads} named companies to check` };
  }

  // 6. Investor reaction (interim public closes) and a Telegraph price cross-check (Truvian).
  async market(q) {
    const e = await eventStudy(q.payload.code, q.payload.from);
    this.calls.push({ ...e.provenance, id: "data_" + q.id, question: q.text, ok: e.ok });
    q.callIds = ["data_" + q.id];
    if (!e.ok) return { status: "failed", answer: e.error };
    const id = "mkt:" + q.payload.code.toLowerCase();
    const holder = this.nodes.get(q.about);
    const f = this.finding({
      kind: "market",
      subject: id,
      object: q.about,
      statement: `${q.payload.code} moved ${signed(e.stockPct)}% from ${e.base.date} to ${e.latest.date}; the S&P/ASX 200 moved ${signed(e.marketPct)}%. Difference ${signed(e.abnormalPct)} points.`,
      status: "observed",
      publishedAt: e.latest.date,
      evidence: [{ url: e.provenance.url, publisher: "Daily closes", publishedAt: e.latest.date, sourceType: "market data" }],
      series: e.series,
      study: { base: e.base, latest: e.latest, stockPct: e.stockPct, marketPct: e.marketPct, abnormalPct: e.abnormalPct, sessions: e.sessions, method: e.method },
      questionId: q.id,
      callId: "data_" + q.id,
      verification: { method: e.method, result: "Pending price cross-check" },
    });
    this.node({
      id,
      name: `${q.payload.code} shareholders`,
      kind: "market",
      status: "observed",
      depth: null,
      firstSeen: e.firstSession?.date || e.latest.date,
      ticker: q.payload.code,
      place: { city: "Sydney", country: "Australia", lat: -33.8646, lon: 151.2099, region: "NSW", basis: "ASX, Sydney" },
      market: { ...f.study, series: e.series, indexSeries: e.indexSeries },
      timeline: [{ at: e.firstSession?.date || e.latest.date, status: "observed", findingId: f.id }],
    });
    this.link({
      from: q.about,
      to: id,
      kind: "market",
      relation: `Investor reaction to ${holder?.name || q.payload.code}`,
      status: "observed",
      firstSeen: e.firstSession?.date || e.latest.date,
      evidence: f.evidence,
      findingIds: [f.id],
    });
    return { answer: `${signed(e.abnormalPct)} points against the index over ${e.sessions} sessions` };
  }
  async price(q) {
    const r = await this.call("price", q.payload, q);
    if (!r.ok) return { status: "failed", answer: r.provenance.error };
    const p = readPrice(r.data);
    if (!p) return { status: "unanswerable", answer: "No price" };
    const mkt = this.nodes.get("mkt:" + q.payload.ticker.toLowerCase());
    const f = this.findings.find((x) => x.kind === "market" && x.subject === "mkt:" + q.payload.ticker.toLowerCase());
    if (f && mkt) {
      const close = mkt.market?.latest?.close;
      const diff = close ? Math.abs(close - p.priceAud) / p.priceAud : null;
      f.verification = {
        ...f.verification,
        result:
          diff == null
            ? `Truvian median A$${p.priceAud}`
            : diff < 0.01
              ? `Latest close A$${close.toFixed(2)} matches Truvian median A$${p.priceAud.toFixed(2)}`
              : `Latest close A$${close.toFixed(2)} differs from Truvian median A$${p.priceAud.toFixed(2)} (${(diff * 100).toFixed(1)}%)`,
        matched: diff != null && diff < 0.01,
        by: MINERS.price.slug,
        callId: r.provenance.id,
      };
      this.node({ id: mkt.id, price: p });
      this.emit("verification", { findingId: f.id, verification: f.verification });
    }
    return { answer: p.answer };
  }

  // 7. Regulator reports that may be due (Sensei).
  async obligations(q) {
    const r = await this.call("obligations", q.payload, q);
    if (!r.ok) return { status: "failed", answer: r.provenance.error };
    const o = readObligations(r.data);
    for (const d of o.deadlines) {
      const reg = REGULATORS.find(([re]) => re.test(`${d.reportTo} ${d.rule}`));
      if (!reg) continue;
      const [, name, id] = reg;
      const f = this.finding({
        kind: "obligation",
        subject: id,
        object: this.origin,
        statement: `${d.report} to ${d.reportTo} under ${d.rule}${d.applies === true ? "" : ", if it applies"}.`,
        status: "conditional",
        publishedAt: this.seed.start,
        needs: d.needs,
        questionId: q.id,
        callId: r.provenance.id,
        verification: { method: "Rules computed in code by the obligations miner", result: d.applies === true ? "Applies" : "Depends on facts not yet known" },
      });
      this.node({
        id,
        name,
        kind: "regulator",
        status: "conditional",
        firstSeen: this.seed.start,
        open: d.needs.map((x) => `Needed to confirm: ${x}`),
        timeline: [{ at: this.seed.start, status: "conditional", findingId: f.id }],
      });
      this.link({
        from: this.origin,
        to: id,
        kind: "obligation",
        relation: `${d.report} (${d.rule})`,
        status: "conditional",
        firstSeen: this.seed.start,
        findingIds: [f.id],
      });
      await this.place(id, name, { hint: "AU" });
    }
    return { answer: o.reporting || o.summary };
  }

  // 8. Media leads (Truvian headlines). Leads corroborate known names; they never create organisations.
  async headlines(q) {
    const r = await this.call("headlines", q.payload, q);
    if (!r.ok) return { status: "failed", answer: r.provenance.error };
    const items = readHeadlines(r.data);
    const names = [...this.nodes.values()].filter((n) => n.kind === "organisation" && n.id !== this.origin);
    for (const h of items) {
      const mentions = names.filter((n) => plain(h.title + " " + (h.snippet || "")).includes(plain(n.name).split(" ")[0]) && plain(n.name).length > 3);
      this.finding({
        kind: "lead",
        subject: mentions[0]?.id || this.origin,
        object: this.origin,
        statement: h.title,
        status: "reported",
        publishedAt: (h.publishedAt || "").slice(0, 10) || null,
        evidence: [{ url: h.url, publisher: h.publisher, publishedAt: (h.publishedAt || "").slice(0, 10), sourceType: "news headline" }],
        mentions: mentions.map((n) => n.id),
        questionId: q.id,
        callId: r.provenance.id,
        verification: { method: "Headline as published", result: "Not verified" },
      });
      if (plain(h.title).includes(plain(this.seed.name.replace(/ Group$/, "")).split(" ")[0]))
        for (const c of mentionsOf(h.title).filter((c) => c.code !== this.seed.asx))
          this.lead(c, q, `${h.publisher || "A headline"} names ${titleCase(c.name)} alongside ${this.seed.display}.`, (h.publishedAt || "").slice(0, 10));
    }
    return { answer: `${items.length} headlines` };
  }

  // 9. Providers that the cascade's organisations share in public DNS. Exposure, never cause.
  async infrastructurePass() {
    if (this.callCount >= this.limits.maxCalls || this.outOfTime()) return;
    const orgs = [...this.nodes.values()]
      .filter((n) => n.kind === "organisation" && n.domain && /\./.test(n.domain))
      .sort((a, b) => (this.depthOf(a.id) - this.depthOf(b.id)) || (a.status === "confirmed" ? -1 : 1))
      .slice(0, 12);
    const batches = [orgs.slice(0, 6), orgs.slice(6, 12)].filter((b) => b.length >= 2);
    await Promise.all(
      batches.map(async (batch) => {
        const q = this.question({
          capability: "infrastructure",
          text: `Which providers do ${batch.map((n) => n.domain).join(", ")} rely on in public DNS, and which do they share?`,
          payload: { domains: batch.map((n) => n.domain).join(",") },
          about: this.origin,
          depth: 1,
          reason: "Shared providers can expose otherwise unrelated organisations at the same time.",
        });
        if (!q) return;
        q.status = "running";
        const r = await this.call("dependencies", q.payload, q);
        if (!r.ok) {
          q.status = "failed";
          q.answer = r.provenance.error;
          return;
        }
        const inf = readInfrastructure(r.data);
        const byDomain = new Map(batch.map((n) => [n.domain, n]));
        for (const u of inf.usage.filter((x) => x.strength === "in use now")) {
          const owner = byDomain.get(u.domain);
          if (!owner) continue;
          const id = "provider:" + plain(u.provider).replace(/ /g, "-");
          this.node({ id, name: u.provider, kind: "provider", status: "observed", depth: null, firstSeen: (u.readAt || "").slice(0, 10) || null });
          const f = this.finding({
            kind: "infrastructure",
            subject: owner.id,
            object: id,
            statement: `${u.domain} uses ${u.provider} for ${u.services.join(", ") || "a published record"}${u.regions.length ? ` (${u.regions.join(", ")})` : ""}.`,
            status: "observed",
            publishedAt: (u.readAt || "").slice(0, 10) || null,
            evidence: u.records.map((rec) => ({ quote: rec, publisher: "Public DNS", publishedAt: (u.readAt || "").slice(0, 10), sourceType: "DNS record" })),
            questionId: q.id,
            callId: r.provenance.id,
            verification: { method: "Passive public DNS read through DNS over HTTPS", result: "Records as published when read" },
          });
          this.link({
            from: owner.id,
            to: id,
            kind: "infrastructure",
            relation: `${u.domain} → ${u.provider}: ${u.services.join(", ")}`,
            status: "observed",
            firstSeen: (u.readAt || "").slice(0, 10) || null,
            evidence: f.evidence,
            findingIds: [f.id],
            regions: u.regions,
          });
        }
        for (const s of inf.shared.filter((x) => x.strength === "in use now" && (x.in_use_now || []).length >= 2)) {
          this.finding({
            kind: "infrastructure",
            subject: "provider:" + plain(s.provider).replace(/ /g, "-"),
            statement: `${s.provider} is in use at ${s.in_use_now.join(", ")}. A shared provider is exposure, not evidence of a common attack.`,
            status: "observed",
            publishedAt: new Date().toISOString().slice(0, 10),
            questionId: q.id,
            callId: r.provenance.id,
            shared: s.in_use_now,
            verification: { method: "Same provider seen in two or more domains", result: `${s.in_use_now.length} organisations` },
          });
        }
        q.status = "answered";
        q.answer = `${inf.usage.length} provider uses, ${inf.shared.length} shared`;
        this.emit("question-done", { question: q });
      }),
    );
  }

  depthOf(id) {
    const links = [...this.links.values()].filter((l) => l.kind !== "infrastructure");
    const d = recomputeDepths([...this.nodes.values()].map((n) => ({ ...n, depth: n.id === this.origin ? 0 : 99 })), links);
    return d.get(id) ?? 1;
  }

  // One line per pair of organisations: a documented dependency absorbs the effect reported along it.
  mergePairs() {
    const rank = { dependency: 0, effect: 1, demand: 2, market: 3, obligation: 4, infrastructure: 5 };
    const byPair = new Map();
    for (const l of [...this.links.values()].sort((a, b) => (rank[a.kind] ?? 9) - (rank[b.kind] ?? 9))) {
      if (l.kind === "infrastructure" || l.kind === "market") continue;
      const k = [l.from, l.to].sort().join("|");
      const keep = byPair.get(k);
      if (!keep) {
        byPair.set(k, l);
        continue;
      }
      keep.status = strongest(keep.status, l.status);
      keep.evidence = dedupeBy([...(keep.evidence || []), ...(l.evidence || [])], (e) => (e?.url || "") + (e?.quote || ""));
      keep.findingIds = [...new Set([...(keep.findingIds || []), ...(l.findingIds || [])])];
      keep.firstSeen = [keep.firstSeen, l.firstSeen].filter(Boolean).sort()[0] || null;
      keep.effects = [...(keep.effects || []), { kind: l.kind, status: l.status, relation: l.relation }];
      this.links.delete(l.id);
    }
  }

  result() {
    this.mergePairs();
    const consequence = [...this.links.values()].filter((l) => l.kind !== "infrastructure");
    const all = [...this.nodes.values()];
    const depths = recomputeDepths(all.map((n) => ({ ...n, depth: n.id === this.origin ? 0 : 99 })), consequence);
    const nodes = all.map((n) => ({
      ...n,
      depth: n.kind === "provider" ? null : depths.get(n.id) ?? null,
      layer: n.kind === "provider" ? "infrastructure" : "consequence",
    }));
    for (const l of this.links.values()) {
      const a = nodes.find((n) => n.id === l.from),
        b = nodes.find((n) => n.id === l.to);
      l.depth = l.kind === "infrastructure" ? null : Math.max(a?.depth ?? 0, b?.depth ?? 0);
    }
    const links = [...this.links.values()];
    const findings = this.findings;
    const graph = {
      schema: "cascade/1",
      incidentId: this.seed.id,
      origin: this.origin,
      seed: { name: this.seed.display, start: this.seed.start, sector: this.seed.sector, asx: this.seed.asx, domain: this.seed.domain },
      generatedAt: new Date().toISOString(),
      durationMs: Date.now() - this.started,
      limits: this.limits,
      nodes,
      links,
      findings,
      questions: this.questions,
      calls: this.calls,
      gaps: GAPS,
    };
    graph.stats = stats(graph);
    graph.stats.calls = this.calls.length;
    graph.stats.telegraphCalls = this.calls.filter((c) => c.routedThroughTelegraph).length;
    graph.stats.questions = this.questions.length;
    graph.stats.openQuestions = this.questions.filter((q) => q.status === "open").length;
    graph.stats.deferred = this.questions.filter((q) => q.status === "deferred").length;
    graph.stats.verifiedQuotes = findings.filter((f) => f.verification?.matched).length;
    graph.version = hash([nodes.map((n) => [n.id, n.status]), links.map((l) => [l.id, l.status]), findings.map((f) => f.key)]).slice(0, 12);
    this.emit("done", { stats: graph.stats, version: graph.version });
    return graph;
  }
}

const IMPACT = /impact|disrupt|lower|weak|wastage|loss|delay|reduc|shortage|cancel|withdraw/i;
const CONTINUITY = /\bcontinues?\b|no material|not (been )?(affected|impacted)|unaffected/i;
const DOWNSTREAM = [
  [/\b(?:broader|wider) ([a-z]+) (sector|industry)\b/i, (m) => `${m[1][0].toUpperCase() + m[1].slice(1)} ${m[2]}`],
  [/\bwholesale (?:channel|customers)\b/i, "Wholesale customers"],
  [/\b(?:contract )?growers\b/i, "Growers"],
  [/\bfarmers\b/i, "Farmers"],
  [/\b(?:transport|logistics|freight) (?:providers|operators|partners|companies)\b/i, "Transport and logistics providers"],
  [/\bfranchisees\b/i, "Franchisees"],
];
const REGIONS = [
  [/\bSouth East Queensland\b/, "SEQ"],
  [/\b(Queensland|QLD)\b/, "QLD"],
  [/\b(New South Wales|NSW)\b/, "NSW"],
  [/\b(Victoria|VIC)\b/, "VIC"],
  [/\b(South Australia|SA)\b/, "SA"],
  [/\b(Western Australia|WA)\b/, "WA"],
  [/\b(Tasmania|TAS)\b/, "TAS"],
  [/\b(Northern Territory|NT)\b/, "NT"],
  [/\b(Australian Capital Territory|ACT|Canberra)\b/, "ACT"],
  [/\bNew Zealand\b/, "NZ"],
  [/\bAdelaide\b/, "SA"],
  [/\bMelbourne\b/, "VIC"],
  [/\bSydney\b/, "NSW"],
  [/\bBrisbane\b/, "QLD"],
  [/\bPerth\b/, "WA"],
  [/\bHobart\b/, "TAS"],
  [/\bDarwin\b/, "NT"],
];
const titleCase = (s) =>
  String(s || "")
    .toLowerCase()
    .replace(/\b(limited|ltd)\.?$/g, "")
    .trim()
    .replace(/\b[a-z]/g, (m) => m.toUpperCase())
    .replace(/\bAnd\b/g, "and");
function measureOf(sentence) {
  const s = sentence.toLowerCase();
  if (/ebit/.test(s)) return "earnings (EBIT) impact";
  if (/sales/.test(s)) return "sales impact";
  if (/revenue/.test(s)) return "revenue impact";
  if (/cost/.test(s)) return "costs";
  return "financial impact";
}

// The same amount for the same organisation is one fact, however many sources repeat it. Keep the primary source.
function mergeMoney(list) {
  const out = new Map();
  for (const m of list) {
    const k = m.low == null ? "x:" + (m.findingId || m.measure) : `${m.sign}:${m.low}:${m.high}`;
    const prev = out.get(k);
    if (!prev) {
      out.set(k, { ...m, alsoReportedBy: [] });
      continue;
    }
    const primary = (x) => /ASX announcement|official/i.test(x.evidence?.sourceType || "");
    const [keep, other] = primary(m) && !primary(prev) ? [{ ...m, alsoReportedBy: prev.alsoReportedBy }, prev] : [prev, m];
    keep.alsoReportedBy = [...(keep.alsoReportedBy || []), { publisher: other.evidence?.publisher, url: other.evidence?.url, publishedAt: other.evidence?.publishedAt }].filter((x) => x.url);
    if (keep.basis !== "confirmed" && other.basis === "confirmed") keep.basis = "confirmed";
    out.set(k, keep);
  }
  return [...out.values()];
}

function dedupeBy(list, fn) {
  const seen = new Set();
  return list.filter((x) => {
    const k = fn(x);
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}
const signed = (v) => (v > 0 ? "+" : "") + v.toFixed(2);

// Nearest state or territory for a headquarters point. Used for labels and footprint regions only.
const CAPITALS = [
  ["NSW", -33.87, 151.21],
  ["VIC", -37.81, 144.96],
  ["QLD", -27.47, 153.03],
  ["WA", -31.95, 115.86],
  ["SA", -34.93, 138.6],
  ["TAS", -42.88, 147.33],
  ["ACT", -35.28, 149.13],
  ["NT", -12.46, 130.85],
];
export function stateOf(lat, lon) {
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  if (lat > -36 && lat < -35 && lon > 148.7 && lon < 149.4) return "ACT";
  let best = null,
    dist = Infinity;
  for (const [code, a, b] of CAPITALS) {
    const d = (lat - a) ** 2 + ((lon - b) * Math.cos((lat * Math.PI) / 180)) ** 2;
    if (d < dist) [best, dist] = [code, d];
  }
  return best;
}

export async function investigate(incidentOrSeed, opts = {}) {
  const seed = incidentOrSeed.timeline ? incidentOrSeed : seedFor(incidentOrSeed);
  return new Investigation(seed, opts).run();
}
export const incidentById = (id) => INCIDENTS.find((i) => i.id === id);
export { STATUS };
