// SPDX-License-Identifier: Apache-2.0
import { INCIDENTS, cite } from "./_lib/records.js";
import { ask as askTelegraph } from "./_lib/telegraph.js";
import { input, read, readJSON, send } from "./_lib/io.js";

const extraction = "CONTENT_EXTRACTION_GENERAL",
  stock = "STOCK_PRICE_ASX_EQUITY",
  uptime = "SERVER_UPTIME_MONITOR_GENERAL";
const doc = {
  minerRegistrationId: 5230,
  minerSlug: "zk-docgraph",
  endpointUrl: "https://telegraph-s2-docgraph.margyn.workers.dev/extract",
};
const extract = {
  minerRegistrationId: 6659,
  minerSlug: "structured-content-extractor",
  endpointUrl: "https://telegraph-answers-p2b.vercel.app/extract",
};
const market = {
  minerRegistrationId: 7046,
  minerSlug: "asuraproof-asx-equity",
  endpointUrl: "https://asuraproof.vercel.app/asx-equity",
};
const health = {
  minerRegistrationId: 6835,
  minerSlug: "asuraproof-uptime-probe",
  endpointUrl: "https://asuraproof.vercel.app/uptime-probe",
};
const peer = {
  minerRegistrationId: 6664,
  minerSlug: "live-api-health-verifier",
  endpointUrl: "https://telegraph-answers-p2b.vercel.app/apihealth",
};
export const MINER_ROUTES = { [extraction]: [doc, extract], [stock]: [market], [uptime]: [health, peer] };
const node = "https://devnode.telegraphprotocol.com/api/";
const keys = { cart: "w23", parcel: "a8", civic: "h20", cloud: "y21", hammer: "b14", bank: "n18", quote: "v12" };
const followKeys = { cart: "w21", parcel: "a8", civic: "h23", cloud: "y14", hammer: "b23", bank: "n9", quote: "v19" };
const checks = {
  w23: ["daily store deliveries ramping up", "Daily store deliveries increasing"],
  w21: [
    "online services will not be restored until the new year",
    "Online services deferred until the new year",
  ],
  w20: ["in the act, stock availability varies", "ACT stock availability varies"],
  a8: ["no impact to australia post", "Postal operations unaffected"],
  a17: ["continued the interim injunction", "Interim injunction extended"],
  y21: ["ikea systems were not affected", "IKEA systems unaffected"],
  y14: ["is now contained", "Yotpo reported containment"],
  h20: ["taken some online forms and portals offline", "Selected forms and portals offline"],
  h23: ["alternative arrangements are available", "Alternative channels available"],
  b23: ["remediated the issue", "Remediation reported"],
  v12: ["this incident has not disrupted any of", "Bazaarvoice services not disrupted"],
  v19: ["no passwords, credit card details or other payment information were accessed", "ABC reports Officeworks said no payment details were accessed"],
};
const normalize = (s) =>
  String(s || "")
    .replace(/&#x27;|&#39;|&rsquo;|’/gi, "'")
    .replace(/&amp;/gi, "&")
    .replace(/&nbsp;|\s+/gi, " ")
    .trim()
    .toLowerCase();
const plain = (s) =>
  normalize(
    s
      .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, " ")
      .replace(/<[^>]{1,6000}>/g, " ")
      .replace(/&quot;|[“”]/g, '"'),
  );
export const getEpoch = async () => {
  try {
    const e = (await readJSON(node + "epoch", { signal: AbortSignal.timeout(4500) })).current_epoch;
    return Number.isInteger(e) ? e : null;
  } catch {
    return null;
  }
};
// Each request is a Telegraph direct miner request (see api/_lib/telegraph.js). Provenance reports the transport used.
const ENDPOINTS = {
  5230: { endpoint: "/extract", method: "POST", intent: "CONTENT_EXTRACTION_GENERAL" },
  6659: { endpoint: "/extract", method: "GET", intent: "CONTENT_EXTRACTION_GENERAL" },
  7046: { endpoint: "/asx-equity", method: "GET", intent: "STOCK_PRICE_ASX_EQUITY" },
  6835: { endpoint: "/uptime-probe", method: "GET", intent: "SERVER_UPTIME_MONITOR_GENERAL" },
  6664: { endpoint: "/apihealth", method: "GET", intent: "API_HEALTH_CHECK_GENERAL" },
};
async function ask(spec, params) {
  const e = ENDPOINTS[spec.minerRegistrationId];
  const miner = { id: String(spec.minerRegistrationId), slug: spec.minerSlug, name: spec.minerSlug, direct: spec.endpointUrl, ...e };
  const r = await askTelegraph(miner, params, { question: params.question || params.content || "" });
  const p = r.provenance;
  return {
    data: r.ok ? r.data : null,
    latencyMs: p.latencyMs,
    spec: {
      ...spec,
      activation: p.registration.activation,
      latencyMs: p.latencyMs,
      transport: p.transport,
      routedThroughTelegraph: p.routedThroughTelegraph,
      receipt: p.receipt,
      costUsd: p.costUsd,
      callId: p.id,
    },
  };
}
export function compareNotice(src, markup, data) {
  const publisher = plain(markup),
    title = normalize(markup.match(/<title[^>]*>([^<]+)/i)?.[1]);
  const same = Boolean(data?.url === src.url && title && title === normalize(data.title));
  const [phrase, label] = checks[src.key] || [];
  const text = normalize(data?.content);
  const supported = Boolean(same && phrase && text.includes(phrase) && publisher.includes(phrase));
  const matched = String(data?.content || "")
    .split("\n")
    .find((s) => phrase && normalize(s).includes(phrase));
  const proof = supported && matched && publisher.includes(normalize(matched));
  const snippet = proof ? phrase : null;
  // A title alone never verifies a service or the truth of the publisher's claim.
  const regions = {};
  if (same && new URL(src.url).hostname === "www.woolworthsgroup.com.au") {
    for (const line of String(data.content || "").split("\n")) {
      const text = normalize(line),
        state = text.match(/^in (?:the )?(wa|tas|act|nt|nsw|vic|sa|qld), /)?.[1];
      if (!state || !publisher.includes(text) || text.length > 650) continue;
      if (/with (known )?gaps in /.test(text)) regions[state.toUpperCase()] = 1;
      else if (text.includes("maintain availability")) regions[state.toUpperCase()] = 0;
    }
  }
  const breakdown = Object.keys(regions).length === 8 ? regions : null;
  const verified = Boolean(proof || breakdown);
  return {
    match: verified,
    regions: breakdown,
    result: verified ? "Source text matched" : same ? "Title only" : "Unverified",
    note: verified
      ? "The miner returned the same URL, title and statement as a separate read of the publisher. This confirms what was published."
      : same
        ? "The title matches. The operational statement still needs review."
        : "The source and the response could not be matched.",
    finding: breakdown
      ? `Reported grocery gaps: ${
          Object.keys(regions)
            .filter((k) => regions[k])
            .join(", ") || "none"
        }`
      : proof
        ? label
        : null,
    snippet,
  };
}
export async function checkNotice(inc, src) {
  const question = `What did ${src.label} report on ${src.at}?`;
  const params = { content: src.url, fields: "title, date" };
  const [primary, second, raw, epoch] = await Promise.all([
    ask(doc, params),
    ask(extract, { ...params, url: src.url, question: `Extract the title and date from ${src.url}` }),
    read(src.url).catch(() => ""),
    getEpoch(),
  ]);
  const providers = [primary, second];
  const evaluated = providers.map((p) => compareNotice(src, raw, p.data));
  const best = evaluated.findIndex((v) => v.match),
    idx =
      best >= 0
        ? best
        : Math.max(
            0,
            evaluated.findIndex((v) => v.result === "Title only"),
          );
  const evaluation = evaluated[idx];
  const chosen = providers[idx];
  const consensus = {
    providersQueried: 2,
    providers: providers.map((p, i) => ({ ...p.spec, result: evaluated[i].result })),
  };
  const summary = evaluation.finding || `${src.label}: ${evaluation.result.toLowerCase()}. Review the notice.`;
  const next = [];
  if (inc.asxTicker && evaluation.match)
    next.push({
      intent: stock,
      question: `What is the current share price of ${inc.asxTicker} on the ASX in Australian dollars?`,
      reason: `Check market context after ${summary}`,
    });
  const nextKey = followKeys[inc.icon];
  if (nextKey !== src.key)
    next.push({
      intent: extraction,
      sourceKey: nextKey,
      question: `What does ${cite(nextKey).label} say about ${inc.title.toLowerCase()}?`,
    });
  if (src.key === "a8" && evaluation.match)
    next.push({
      intent: extraction,
      sourceKey: "a17",
      question: "Has the same notice been updated since the interim order?",
    });
  return {
    ok: !!chosen.data,
    incidentId: inc.id,
    executedAt: new Date().toISOString(),
    question,
    summary,
    source: src,
    evaluation,
    consensus,
    answer: {
      url: chosen.data?.url,
      title: String(chosen.data?.title || "").slice(0, 240),
      matchedText: evaluation.snippet,
      method: chosen.data?.method,
      asOf: chosen.data?.as_of,
    },
    provenance: { ...chosen.spec, intent: extraction, telegraphEpoch: epoch },
    autonomousFollowUpQuestions: next,
  };
}
async function quote(inc, ticker) {
  const question = `What is the current share price of ${ticker} on the ASX in Australian dollars?`;
  const source = `https://asx.api.markitdigital.com/asx-research/1.0/companies/${ticker}/header`;
  const [result, reference, epoch] = await Promise.all([
    ask(market, { question }),
    readJSON(source).catch(() => null),
    getEpoch(),
  ]);
  const a = result.data,
    ref = reference?.data;
  const valid = a?.ticker === ticker && a.currency === "AUD" && Number.isFinite(a.price_aud) && a.price_aud > 0;
  const match = !!(valid && ref?.symbol === ticker && Math.abs(ref.priceLast - a.price_aud) < 0.0001);
  const evaluation = {
    match,
    result: match ? "Price matched" : "Unverified",
    reference: ref?.priceLast ?? null,
    source,
    note: "Separate ASX read. The miner may use this same feed. Price changes do not show cause.",
  };
  const follow =
    valid && inc.peer && ticker !== inc.peer
      ? [
          {
            intent: stock,
            question: `What is the current share price of ${inc.peer} on the ASX in Australian dollars?`,
            reason: `Compare ${ticker} at $${a.price_aud} with a sector peer.`,
          },
        ]
      : [];
  return {
    ok: valid,
    incidentId: inc.id,
    executedAt: new Date().toISOString(),
    question,
    answer: a,
    evaluation,
    consensus: { providersQueried: 1 },
    summary: valid ? `${ticker} $${a.price_aud.toFixed(2)} AUD · ${evaluation.result}` : "Price unavailable",
    provenance: { ...result.spec, intent: stock, telegraphEpoch: epoch },
    autonomousFollowUpQuestions: follow,
  };
}
// Compatibility check limited to the existing public service-status example.
async function serviceStatus(inc) {
  const question =
    "Check live server availability, TLS reachability and latency of https://immi.homeaffairs.gov.au.";
  const [one, two, epoch] = await Promise.all([ask(health, { question }), ask(peer, { question }), getEpoch()]);
  const status = one.data?.http_status;
  const match = Number.isInteger(status) && status === two.data?.http_status;
  return {
    ok: !!one.data,
    incidentId: inc.id,
    question,
    executedAt: new Date().toISOString(),
    answer: one.data,
    summary: "Public website sample only",
    evaluation: {
      match,
      result: match ? "HTTP status matched" : "Unverified",
      note: "A response from the public website does not establish form availability.",
    },
    provenance: { ...one.spec, telegraphEpoch: epoch, intent: uptime },
    consensus: { providersQueried: 2, peer: two.spec, peerStatus: two.data?.http_status ?? null },
    autonomousFollowUpQuestions: ["h20", "h23"].map((sourceKey) => ({
      intent: extraction,
      sourceKey,
      question: `What did ${cite(sourceKey).label} report?`,
    })),
  };
}
export async function runCascadeInvestigation({
  incidentId = INCIDENTS[0].id,
  intent = extraction,
  question = "",
  sourceKey,
  follow = false,
} = {}) {
  const inc = INCIDENTS.find((i) => i.id === incidentId);
  const bad = {
    statusCode: 400,
    payload: { ok: false, error: "Choose a supported incident, source or ticker." },
  };
  if (!inc || typeof question !== "string" || question.length > 1200) return bad;
  let payload;
  if (intent === stock) {
    const ticker = [inc.asxTicker, inc.peer].find(
      (t) => t && new RegExp(`\\b${t}\\b`, "i").test(question || inc.asxTicker),
    );
    if (!ticker) return bad;
    payload = await quote(inc, ticker);
    if (follow === true && payload.ok && ticker === inc.asxTicker && inc.peer)
      payload.followUp = await quote(inc, inc.peer);
  } else if (intent === uptime && inc.icon === "civic") payload = await serviceStatus(inc);
  else if (intent === extraction) {
    const src = inc.sources.find((s) => s.key === (sourceKey || keys[inc.icon]));
    if (!src || src.url.endsWith(".pdf")) return bad;
    payload = await checkNotice(inc, src);
    if (follow === true && payload.ok) {
      const hop = payload.autonomousFollowUpQuestions[0];
      if (hop?.intent === stock) payload.followUp = await quote(inc, inc.asxTicker);
      else if (hop?.sourceKey && !cite(hop.sourceKey).url.endsWith(".pdf"))
        payload.followUp = await checkNotice(inc, cite(hop.sourceKey));
    }
  } else return bad;
  return { statusCode: payload.ok ? 200 : 502, payload };
}
export const config = { maxDuration: 45 };
export default async function handler(req, res) {
  try {
    const args =
      req.method === "POST"
        ? await input(req)
        : Object.fromEntries(new URL(req.url, "https://cascade.local").searchParams);
    const { statusCode, payload } = await runCascadeInvestigation(args);
    send(res, payload, statusCode);
  } catch {
    send(res, { ok: false, error: "Invalid investigation request." }, 400);
  }
}
