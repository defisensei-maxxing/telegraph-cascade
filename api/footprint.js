// SPDX-License-Identifier: Apache-2.0
// POST /api/footprint { orgName?, domain?, suppliers?: [], customers?: [], states?: [], industries?: [], gridDate?: "YYYY-MM-DD", contracts?: [{ supplier, terms }] }
// Returns every route by which a cascade could reach the organisation, with the evidence for each step.
import { footprint } from "./_lib/footprint.js";
import { input, send } from "./_lib/io.js";
import { SOCI_SECTORS } from "./_lib/records.js";

export const config = { maxDuration: 45 };
const strings = (v, n = 20) => (Array.isArray(v) ? v.filter((x) => typeof x === "string").slice(0, n).map((x) => x.slice(0, 80)) : []);

export default async function handler(req, res) {
  if (req.method !== "POST")
    return send(res, {
      ok: true,
      catalog: { states: ["NSW", "VIC", "QLD", "WA", "SA", "TAS", "ACT", "NT"], sociSectors: SOCI_SECTORS },
      usage: "POST orgName, domain, suppliers, customers, states, industries, gridDate (YYYY-MM-DD, optional: the market day to check for grid events; default the last 24 hours), contracts (optional, up to 3 of { supplier, terms }: what each would owe after 24 hours, 7 days and 30 days)",
    });
  let b;
  try {
    b = await input(req);
  } catch {
    return send(res, { ok: false, error: "Invalid request" }, 400);
  }
  const result = await footprint({
    orgName: typeof b.orgName === "string" ? b.orgName.slice(0, 80) : "",
    domain: typeof b.domain === "string" ? b.domain.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\/.*$/, "") : "",
    suppliers: strings(b.suppliers),
    customers: strings(b.customers),
    states: strings(b.states, 8),
    industries: strings(b.industries, 10),
    gridDate: typeof b.gridDate === "string" ? b.gridDate.slice(0, 10) : "",
    contracts: b.contracts,
  });
  send(res, { ok: true, ...result });
}
