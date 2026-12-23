// SPDX-License-Identifier: LicenseRef-zkasuran-SAND-1.0
import { feed, monitor } from "./_lib/signals.js";
import { send } from "./_lib/io.js";
import { updatedCases } from "./_lib/current.js";
export const config = { maxDuration: 90 };
export default async function handler(req, res) {
  const params = new URL(req.url, "https://cascade.local").searchParams;
  const run = params.has("run");
  if (run && (!process.env.CRON_SECRET || req.headers.authorization !== `Bearer ${process.env.CRON_SECRET}`))
    return send(res, { ok: false, error: "Unauthorised" }, 401);
  try {
    if (run) return send(res, { ok: true, ...(await monitor()) });
    const offset = Number(params.get("offset") || 0);
    if (!Number.isSafeInteger(offset) || offset < 0)
      return send(res, { ok: false, error: "Invalid offset" }, 400);
    const data = await feed(offset);
    const { regional, ...publicFeed } = data;
    const latest = updatedCases(regional)[0];
    send(res, { ok: true, ...publicFeed, regionalCase: latest.regionalUpdate ? latest : null });
  } catch {
    send(res, { ok: false, error: "Monitor unavailable" }, 503);
  }
}
