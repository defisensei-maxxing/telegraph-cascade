#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Resolves headquarters for organisation names via Wikidata, one request at a time, and stores them in
// api/_lib/places.json. Usage: node tools/bake_places.mjs "Name One" "Name Two" ... or --from public/data/cascades
// Manual corrections live in OVERRIDES below, each with its Wikidata item, so every location stays traceable.
import fs from "node:fs";
import path from "node:path";
import { lookup, norm } from "../api/_lib/places.js";

const file = path.join(process.cwd(), "api", "_lib", "places.json");
const store = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : {};
// Wikidata items chosen by hand where the automatic search picks the wrong entity.
const OVERRIDES = {
  "woolworths group": "Q3249145",
  "endeavour group": "Q107348258",
  coles: "Q1108172",
  amazon: "Q3884",
  nab: "Q1430985",
  telstra: "Q721162",
  microsoft: "Q2283",
  yotpo: "Q55638437",
  bazaarvoice: "Q812651",
  metcash: "Q23073728",
  aldi: "Q125054",
  inghams: "Q6032466",
  bunnings: "Q4997829",
  "australia post": "Q1142936",
  "department of home affairs": "Q39071190",
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let names = process.argv.slice(2);
if (names[0] === "--from") {
  const dir = names[1];
  names = [];
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith(".json"))) {
    const g = JSON.parse(fs.readFileSync(path.join(dir, f), "utf8"));
    for (const n of g.nodes || []) if (n.kind === "organisation" || n.kind === "regulator") names.push(n.name);
  }
}
names = [...new Set(names)];
let added = 0;
for (const name of names) {
  const k = norm(name);
  if (store[k] && !process.env.REFRESH) continue;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const qid = OVERRIDES[k];
      const p = qid ? await lookup(name, { qid }) : await lookup(name, { hint: "AU" });
      store[k] = p ? { ...p, confidence: qid ? "reviewed" : "automatic match" } : null;
      console.log(name.padEnd(36), p ? `${p.qid} ${p.label} | ${p.city || "-"}, ${p.country || "-"} | ${p.description || ""}` : "no match");
      added++;
      break;
    } catch (e) {
      console.log(name, "retry", e.message);
      await sleep(4000 * (attempt + 1));
    }
  }
  await sleep(1200);
}
fs.writeFileSync(file, JSON.stringify(Object.fromEntries(Object.entries(store).sort()), null, 1) + "\n");
console.log(`places.json: ${Object.keys(store).length} entries (${added} looked up)`);
