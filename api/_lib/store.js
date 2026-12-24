// SPDX-License-Identifier: Apache-2.0
// Cascade versions. Private Blob storage when linked (history kept, never overwritten), else the baked snapshot.
import { readFileSync, existsSync } from "node:fs";
import path from "node:path";
import { get, put } from "@vercel/blob";
import { bounded } from "./io.js";
import { diff } from "../../public/core.js";

const enabled = () => Boolean(process.env.BLOB_READ_WRITE_TOKEN);
const baked = (id) => path.join(process.cwd(), "public", "data", "cascades", `${id}.json`);
const memory = new Map();

async function readBlob(name) {
  const file = await get(name, { access: "private", useCache: false, abortSignal: AbortSignal.timeout(6000) });
  if (!file || file.statusCode !== 200) return null;
  return JSON.parse(await bounded(file.stream, 8_000_000));
}
async function writeBlob(name, value) {
  await put(name, JSON.stringify(value), {
    access: "private",
    contentType: "application/json",
    allowOverwrite: true,
    abortSignal: AbortSignal.timeout(12000),
  });
}

export function snapshot(id) {
  if (!/^[a-z0-9-]{3,60}$/.test(id)) return null;
  const file = baked(id);
  return existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : null;
}

/** Latest stored cascade for an incident: Blob, then this instance's memory, then the baked snapshot. */
export async function latest(id) {
  if (enabled())
    try {
      const v = await readBlob(`cascade/${id}/latest.json`);
      if (v) return { ...v, storage: "blob" };
    } catch {}
  if (memory.has(id)) return { ...memory.get(id), storage: "memory" };
  const s = snapshot(id);
  return s ? { ...s, storage: "snapshot" } : null;
}

export async function history(id) {
  if (enabled())
    try {
      return (await readBlob(`cascade/${id}/history.json`)) || [];
    } catch {}
  const s = snapshot(id);
  return s ? [{ version: s.version, at: s.generatedAt, stats: s.stats, transport: s.snapshot?.transport, change: null }] : [];
}

/** Saves a new version and returns what changed since the previous one. Earlier versions stay readable. */
export async function save(graph) {
  const prev = await latest(graph.incidentId);
  const change = diff(prev && prev.version !== graph.version ? prev : prev ? graph : null, graph);
  const entry = {
    version: graph.version,
    at: graph.generatedAt,
    stats: graph.stats,
    transport: summarise(graph.calls),
    change: {
      addedNodes: change.addedNodes?.length || 0,
      statusChanges: change.statusChanges || [],
      newFindings: (change.newFindings || []).slice(0, 12),
      first: !!change.first,
    },
  };
  memory.set(graph.incidentId, graph);
  if (enabled()) {
    const list = await history(graph.incidentId).catch(() => []);
    if (list[0]?.version !== graph.version) {
      await writeBlob(`cascade/${graph.incidentId}/${graph.version}.json`, graph);
      await writeBlob(`cascade/${graph.incidentId}/history.json`, [entry, ...list].slice(0, 200));
    }
    await writeBlob(`cascade/${graph.incidentId}/latest.json`, graph);
  }
  return { change, entry, previous: prev?.version || null };
}

export async function version(id, v) {
  if (enabled() && /^[a-f0-9]{12}$/.test(v))
    try {
      return await readBlob(`cascade/${id}/${v}.json`);
    } catch {}
  const s = snapshot(id);
  return s?.version === v ? s : null;
}

export function summarise(calls = []) {
  const by = {};
  for (const c of calls) by[c.transport] = (by[c.transport] || 0) + 1;
  return by;
}

function bakedCandidates() {
  const file = path.join(process.cwd(), "public", "data", "discovered.json");
  try {
    return existsSync(file) ? JSON.parse(readFileSync(file, "utf8")).candidates || [] : [];
  } catch {
    return [];
  }
}
export async function candidates() {
  if (!enabled()) return memory.get("__candidates") || bakedCandidates();
  try {
    return (await readBlob("cascade/discovered.json")) || bakedCandidates();
  } catch {
    return bakedCandidates();
  }
}
export async function saveCandidates(list) {
  memory.set("__candidates", list);
  if (enabled()) await writeBlob("cascade/discovered.json", list);
}
