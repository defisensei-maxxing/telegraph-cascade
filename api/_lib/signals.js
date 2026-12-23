// SPDX-License-Identifier: LicenseRef-zkasuran-SAND-1.0
import { createHash, createHmac } from "node:crypto";
import { get, put, head } from "@vercel/blob";
import { bounded, read } from "./io.js";
import { checkNotice, runCascadeInvestigation, getEpoch } from "../investigate.js";
import { INCIDENTS, CALIBRATION_LEDGER, cite } from "./records.js";
import { computeBrierMetrics } from "./cascade-data.js";

const filename = "cascade/stream-v1.json";
const blank = () => ({ events: [], lastRun: null, ledger: CALIBRATION_LEDGER });
const enabled = () => Boolean(process.env.BLOB_READ_WRITE_TOKEN);
const index = "https://www.woolworthsgroup.com.au/au/en/cyber-incident.html";
const digest = (v) => createHash("sha256").update(JSON.stringify(v)).digest("hex");

async function readHistory(writing = false) {
  if (!enabled()) return blank();
  const file = await get(filename, {
    access: "private",
    useCache: false,
    abortSignal: AbortSignal.timeout(6000),
  });
  if (!file) return blank();
  if (file.statusCode !== 200) throw Error("History unavailable");
  const value = JSON.parse(await bounded(file.stream, 6000000));
  if (!Array.isArray(value.events) || !Array.isArray(value.ledger)) throw Error("Invalid history");
  // Compressed responses carry weak validators. Only the matching strong
  // metadata ETag can guard a replacement if another job is finishing.
  if (!writing) return value;
  const { etag } = await head(filename, { abortSignal: AbortSignal.timeout(6000) });
  if (!etag || etag !== file.blob.etag.replace(/^W\//, "")) throw Error("History changed during read");
  return { ...value, etag };
}
export function discover(raw) {
  const links = new Map();
  for (const [, path, html] of raw.matchAll(
    /href="(\/au\/en\/our-newsroom\/media-releases\/latest-news\/20\d\d\/[\w-]{1,180}\.html)"[^>]*>([\s\S]{0,4000}?)<\/a>/gi,
  )) {
    const label = html.match(/<p class="cmp-teaser__content__title[^>]*>([^<]{1,260})</i)?.[1].trim() || "";
    const day = label.match(/^(\d\d?) ([A-Za-z]+)\b/);
    if (!day || !/(?:services|supply|distribution|cyber|online|delivery)/i.test(label)) continue;
    const timestamp = Date.parse(`${day[1]} ${day[2]} ${path.split("/").at(-2)} 00:00 GMT`);
    if (!Number.isFinite(timestamp) || timestamp > Date.now()) continue;
    const at = new Date(timestamp).toISOString().slice(0, 10);
    if (at <= "2026-12-20") continue;
    const url = new URL(path, index).href;
    links.set(url, { at, url, label, key: "notice-" + digest(url).slice(0, 12) });
  }
  return [...links.values()].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 3);
}
export function extendLedger(ledger, checks) {
  const updated = ledger.map((r) => ({ ...r }));
  for (const r of checks
    .filter((c) => c.evaluation?.match && c.evaluation.regions)
    .sort((a, b) => a.source.at.localeCompare(b.source.at))) {
    const open = updated.filter((x) => x.outcome === null);
    if (open.length !== 8 || r.source.at <= open[0].issuedAt) continue;
    for (const item of open) {
      const outcome = r.evaluation.regions[item.region];
      if (![0, 1].includes(outcome)) throw Error("Incomplete state bulletin");
      item.outcome = outcome;
      item.resolvedAt = r.source.at;
      item.source = r.source;
      updated.push({
        ...item,
        id: r.source.key + "-" + item.region,
        issuedAt: r.source.at,
        inputs: [...item.inputs, r.source],
        provider: "Cascade · regional frequency",
        probability: (item.probability * item.inputs.length + outcome) / (item.inputs.length + 1),
        outcome: null,
        resolvedAt: null,
        source: null,
      });
    }
  }
  return updated;
}
export function mergeEvents(old, reports) {
  const next = [];
  for (const r of reports) {
    const id = r.incidentId + ":" + (r.source?.key || r.provenance.intent);
    const version = digest([id, r.evaluation.result, r.summary, r.followUp?.summary, r.evaluation.regions]);
    const previous = old.find((e) => e.id === id);
    if (previous?.version === version) continue;
    next.push({ ...r, id, version, at: r.executedAt, previous: previous?.summary ?? null });
  }
  return next;
}
export async function deliver(events, env = process.env, transport = fetch) {
  const { CASCADE_WEBHOOK_URL: url, CASCADE_WEBHOOK_SECRET: key } = env;
  if (!url || !key || !events.length) return "inactive";
  try {
    if (new URL(url).protocol !== "https:") return "invalid destination";
    const body = JSON.stringify({ event: "cascade.incident.material_delta", events });
    const sig = "sha256=" + createHmac("sha256", key).update(body).digest("hex");
    const response = await transport(url, {
      method: "POST",
      redirect: "error",
      signal: AbortSignal.timeout(6000),
      body,
      headers: { "Content-Type": "application/json", "X-Cascade-Signature-256": sig },
    });
    await response.body?.cancel();
    return response.ok ? "delivered" : "failed";
  } catch {
    return "failed";
  }
}
export async function monitor() {
  if (!enabled()) throw Error("Link private storage before scheduling.");
  const { etag, ...history } = await readHistory(true);
  const [pages, checks] = await Promise.all([
    read(index)
      .then(discover)
      .catch(() => null),
    Promise.all(
      INCIDENTS.map(async (i) => (await runCascadeInvestigation({ incidentId: i.id, follow: true })).payload),
    ),
  ]);
  const first = INCIDENTS[0];
  const extra = (pages || []).filter((p) => !first.sources.some((s) => s.url === p.url));
  const reports = [
    ...checks,
    ...(await Promise.all([cite("w20"), ...extra].map((src) => checkNotice(first, src)))),
  ];
  const changes = mergeEvents(history.events, reports);
  const events = [...changes, ...history.events].sort((a, b) => b.at.localeCompare(a.at));
  const ledger = extendLedger(history.ledger, reports);
  const next = {
    events,
    ledger,
    lastRun: new Date().toISOString(),
    indexRead: pages !== null,
    checked: reports.length,
  };
  const body = JSON.stringify(next);
  if (Buffer.byteLength(body) > 5500000) throw Error("Archive history before next update");
  await put(filename, body, {
    access: "private",
    contentType: "application/json",
    allowOverwrite: !!etag,
    ifMatch: etag,
    abortSignal: AbortSignal.timeout(12000),
  });
  return {
    checked: reports.length,
    changes: changes.length,
    matched: reports.filter((r) => r.evaluation.match).length,
    webhook: await deliver(changes),
    lastRun: next.lastRun,
  };
}
export async function feed(offset = 0, withEpoch = true) {
  const [data, epoch] = await Promise.all([readHistory(), withEpoch ? getEpoch() : null]);
  const regional = data.events
    .filter((e) => e.evaluation?.regions && e.evaluation.match && e.source.at > "2026-12-20")
    .sort((a, b) => b.source.at.localeCompare(a.source.at));
  const events = data.events.slice(offset, offset + 40);
  return {
    epoch,
    lastRun: data.lastRun,
    checked: data.checked,
    indexRead: data.indexRead,
    regional,
    events,
    nextOffset: offset + events.length < data.events.length ? offset + events.length : null,
    calibration: { metrics: computeBrierMetrics(data.ledger), ledger: data.ledger },
  };
}
