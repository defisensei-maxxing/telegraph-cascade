// SPDX-License-Identifier: Apache-2.0
// New incident discovery. Headlines name companies; each named ASX company's own announcements decide
// whether it disclosed a cyber incident. Only a company's own notice creates a candidate incident.
import { ask } from "./telegraph.js";
import { MINERS, readHeadlines, readDisclosures } from "./capabilities.js";
import { mentions } from "./entities.js";
import { INCIDENTS } from "./records.js";

const CYBER = /cyber|security incident|data (breach|security)|unauthori[sz]ed access|ransomware|outage/i;
const TOPICS = ["Australia cyber attack", "Australia data breach", "Australian company cyber incident"];

export async function discoverIncidents({ since = null, env = process.env, maxCompanies = 6 } = {}) {
  const calls = [];
  const from = since || new Date(Date.now() - 14 * 86400e3).toISOString().slice(0, 10);
  const lists = await Promise.all(
    TOPICS.map((topic) => ask(MINERS.headlines, { topic }, { question: `Current headlines: ${topic}`, env })),
  );
  const named = new Map();
  for (const l of lists) {
    calls.push(l.provenance);
    for (const h of readHeadlines(l.data))
      if (CYBER.test(h.title))
        for (const c of mentions(h.title, { minCap: 50_000_000 }))
          if (!named.has(c.code)) named.set(c.code, { company: c, headline: h });
  }
  const tracked = new Set(INCIDENTS.map((i) => i.asxTicker).filter(Boolean));
  const checks = [...named.values()].filter((x) => !tracked.has(x.company.code)).slice(0, maxCompanies);
  const found = [];
  await Promise.all(
    checks.map(async ({ company, headline }) => {
      const r = await ask(MINERS.disclosures, { entity: company.code, period: `since ${from}` }, {
        question: `Has ${company.name} disclosed a cyber incident to the ASX since ${from}?`,
        env,
      });
      calls.push(r.provenance);
      const d = readDisclosures(r.data);
      const notice = d.filings.find((f) => CYBER.test(f.headline));
      if (!notice) return;
      found.push({
        id: `au-${company.code.toLowerCase()}-${notice.date}`,
        organisation: titleCase(company.name),
        asx: company.code,
        industry: company.industry,
        marketCap: company.cap,
        start: notice.date,
        title: notice.headline,
        notice,
        lead: headline,
        discoveredAt: new Date().toISOString(),
        status: "candidate",
        basis: "The company's own ASX announcement",
        callIds: [r.provenance.id],
      });
    }),
  );
  return { candidates: found.sort((a, b) => b.start.localeCompare(a.start)), calls, checked: checks.length };
}

export function seedFromCandidate(c) {
  return {
    id: c.id,
    name: c.organisation,
    display: c.organisation,
    asx: c.asx,
    domain: null,
    rewind: null,
    consumer: false,
    sector: c.industry,
    start: c.start,
    title: c.title,
    summary: `${c.organisation} told the ASX on ${c.start}: "${c.title}".`,
    services: [],
    timeline: [
      {
        at: c.start,
        delta: c.title,
        known: `ASX announcement by ${c.organisation}.`,
        source: { key: "asx", label: `${c.organisation} · ASX announcement`, url: c.notice.url, at: c.start },
      },
    ],
    discovered: true,
  };
}
const titleCase = (s) =>
  String(s || "")
    .toLowerCase()
    .replace(/\b(limited|ltd)\.?$/g, "")
    .trim()
    .replace(/\b[a-z]/g, (m) => m.toUpperCase());
