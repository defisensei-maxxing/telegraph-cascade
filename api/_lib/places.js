// SPDX-License-Identifier: Apache-2.0
// Where an organisation is headquartered, from Wikidata (P159 headquarters location, P625 coordinates).
// A location places a node on the map. It is not evidence of geographic impact.
import { readFileSync } from "node:fs";
import { bounded } from "./io.js";

const UA = { "user-agent": "TelegraphCascade/3 (https://github.com/zkasuran/telegraph-cascade)", accept: "application/json" };
const API = "https://www.wikidata.org/w/api.php";
let store = {};
try {
  store = JSON.parse(readFileSync(new URL("./places.json", import.meta.url), "utf8"));
} catch {}
const memo = new Map();
const ORGISH =
  /compan|corporat|business|retail|supermarket|bank|agency|department|organi[sz]ation|manufactur|software|provider|chain|brand|enterprise|government|postal|telecom|producer|operator|platform|clothing|firm|conglomerate|multinational|subsidiary|authority|office|service|group|retailer|maker|developer|cloud|consult|logistic|label|store|jewel|fashion|apparel|cosmetic|skincare/i;
const NOT_ORG = /capital|city|town|suburb|village|river|human settlement|locality|film|song|album|novel|species|family name|given name|painting|episode/i;

export const norm = (name) =>
  String(name || "")
    .toLowerCase()
    .replace(/[’']/g, "")
    .replace(/\b(limited|ltd|pty|inc|plc)\b\.?/g, "")
    .replace(/[^a-z0-9& ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

async function getJSON(params, timeout = 6000) {
  const url = API + "?" + new URLSearchParams({ format: "json", ...params });
  const r = await fetch(url, { headers: UA, redirect: "error", signal: AbortSignal.timeout(timeout) });
  if (!r.ok) throw Error(`Wikidata HTTP ${r.status}`);
  return JSON.parse(await bounded(r.body, 3_000_000));
}
const claim = (e, p) => e?.claims?.[p]?.find((c) => c.rank !== "deprecated")?.mainsnak?.datavalue?.value;

export async function lookup(name, { lei = null, hint = "", qid: given = null } = {}) {
  let qid = given,
    description = null,
    label = null;
  if (!qid && lei) {
    const s = await getJSON({ action: "query", list: "search", srsearch: `haswbstatement:P1278=${lei}`, srlimit: "1" });
    qid = s?.query?.search?.[0]?.title || null;
  }
  if (!qid) {
    const s = await getJSON({ action: "wbsearchentities", search: name, language: "en", type: "item", limit: "7" });
    const options = (s.search || []).filter((x) => ORGISH.test(x.description || "") && !NOT_ORG.test(x.description || ""));
    const pick =
      options.find((x) => /australi/i.test(x.description || "") && hint === "AU") ||
      options.find((x) => (x.label || "").toLowerCase() === name.toLowerCase()) ||
      options[0];
    if (!pick) return null;
    qid = pick.id;
  }
  const e = (await getJSON({ action: "wbgetentities", ids: qid, props: "claims|labels|descriptions", languages: "en" }))
    .entities?.[qid];
  if (!e) return null;
  label = e.labels?.en?.value || name;
  description = e.descriptions?.en?.value || null;
  const hq = claim(e, "P159")?.id;
  const hqClaim = e.claims?.P159?.[0];
  let coords = hqClaim?.qualifiers?.P625?.[0]?.datavalue?.value || claim(e, "P625");
  let city = null,
    country = claim(e, "P17")?.id || null;
  if (hq) {
    const h = (await getJSON({ action: "wbgetentities", ids: hq, props: "claims|labels", languages: "en" })).entities?.[hq];
    city = h?.labels?.en?.value || null;
    coords = coords || claim(h, "P625");
    // The headquarters' own country beats the organisation's, which can list every market it trades in.
    country = claim(h, "P17")?.id || country;
  }
  const site = claim(e, "P856");
  let countryName = null;
  if (country) {
    const c = (await getJSON({ action: "wbgetentities", ids: country, props: "labels", languages: "en" })).entities?.[country];
    countryName = c?.labels?.en?.value || null;
  }
  return {
    name,
    qid,
    label,
    description,
    city,
    country: countryName,
    countryId: country,
    lat: Number.isFinite(coords?.latitude) ? Number(coords.latitude.toFixed(4)) : null,
    lon: Number.isFinite(coords?.longitude) ? Number(coords.longitude.toFixed(4)) : null,
    website: typeof site === "string" ? site : null,
    source: `https://www.wikidata.org/wiki/${qid}`,
    resolvedAt: new Date().toISOString().slice(0, 10),
  };
}

/** Stored place for a name, else a live Wikidata lookup (cached). Never throws. */
export async function placeOf(name, opts = {}) {
  const k = norm(name);
  if (store[k] !== undefined) return store[k];
  if (memo.has(k)) return memo.get(k);
  if (opts.offline) return null;
  let v = null;
  try {
    v = await lookup(name, opts);
    if (v) v.confidence = "automatic match";
  } catch {
    v = null;
  }
  memo.set(k, v);
  return v;
}
export const storedPlaces = () => store;
export const domainOf = (place) => {
  try {
    return place?.website ? new URL(place.website).hostname.replace(/^www\./, "") : null;
  } catch {
    return null;
  }
};
