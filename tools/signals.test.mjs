// SPDX-License-Identifier: LicenseRef-zkasuran-SAND-1.0
import test from "node:test";
import assert from "node:assert/strict";
import { INCIDENTS, CALIBRATION_LEDGER, computeBrierMetrics, cite, replay } from "../api/_lib/cascade-data.js";
import { compareNotice, runCascadeInvestigation } from "../api/investigate.js";
import { deliver, discover, extendLedger, mergeEvents } from "../api/_lib/signals.js";
import { createHmac } from "node:crypto";
import handler from "../api/signals.js";
import { updatedCases } from "../api/_lib/current.js";

test("Webhook collector receives a signed copy of the change set only", async () => {
  const env = { CASCADE_WEBHOOK_URL: "https://example.org/events", CASCADE_WEBHOOK_SECRET: "local-test-only" };
  const changes = [{ summary: "Test revision" }];
  let sent;
  const status = await deliver(changes, env, async (url, opts) => {
    sent = { url, ...opts };
    return new Response(null, { status: 204 });
  });
  assert.equal(status, "delivered");
  assert.equal(sent.url, env.CASCADE_WEBHOOK_URL);
  assert.equal(sent.redirect, "error");
  assert.deepEqual(JSON.parse(sent.body).events, changes);
  assert.equal(
    sent.headers["X-Cascade-Signature-256"],
    "sha256=" + createHmac("sha256", env.CASCADE_WEBHOOK_SECRET).update(sent.body).digest("hex"),
  );
  assert.equal(await deliver([], env), "inactive");
});

test("A subsequent state breakdown changes the displayed map and keeps earlier history", () => {
  const bulletin = {
    incidentId: INCIDENTS[0].id,
    source: { at: "2026-12-25", url: "https://example.org/new" },
    summary: "Test update",
    evaluation: { match: true, regions: { NSW: 1, VIC: 0, QLD: 0, SA: 1, NT: 0, TAS: 0, ACT: 0, WA: 0 } },
  };
  const [latest] = updatedCases([
    bulletin,
    { ...bulletin, source: { at: "2026-12-24", url: "https://example.org/prior" } },
  ]);
  assert.equal(latest.replaySteps.at(-2).at, "2026-12-24");
  assert.deepEqual(latest.affectedStates, ["NSW", "SA"]);
  assert.deepEqual(
    latest.branches.flatMap((b) => b.hubs),
    ["ADL"],
  );
  assert.deepEqual(replay(latest, 2), replay(INCIDENTS[0], 2));
  assert.equal(INCIDENTS[0].affectedStates.length, 6);
});

test("Replay cannot leak forecasts, status, money or later notices", () => {
  for (const item of INCIDENTS)
    for (const s of item.replaySteps) {
      const historical = replay(item, s.step);
      assert.deepEqual(Object.keys(historical).sort(), ["asOf", "id", "organisation", "replaySteps"]);
      assert.ok(historical.replaySteps.every((t) => t.at <= s.at));
      assert.equal(historical.asOf, s.at);
    }
});
test("A matching title or an unrelated document cannot corroborate a finding", () => {
  const s = cite("w23"),
    body = "<title>Delivery update</title><p>Daily store deliveries ramping up.</p>";
  const data = { title: "Delivery update", content: "Daily store deliveries ramping up.", url: s.url };
  assert.ok(compareNotice(s, body, data).match);
  for (const extra of [
    { url: "https://example.org" },
    { content: "Daily store deliveries ramping up despite a closure." },
    { content: "" },
    { title: "New update" },
  ]) {
    assert.equal(compareNotice(s, body, { ...data, ...extra }).match, false);
  }
  assert.equal(compareNotice(s, body.replace("Daily", "No"), data).match, false);
});
test("Unmatched and earlier bulletins keep predictions open. Matched observations settle once.", () => {
  const rows = CALIBRATION_LEDGER,
    region = { WA: 0, TAS: 0, NSW: 0, QLD: 0, NT: 1, ACT: 0, VIC: 1, SA: 0 };
  const observed = { evaluation: { match: true, regions: region }, source: { key: "test", at: "2026-12-25" } };
  const settled = extendLedger(rows, [observed, observed]);
  assert.equal(computeBrierMetrics(settled).resolvedCount, 24);
  assert.equal(settled.length, 32);
  assert.equal(settled.find((r) => r.id === "w20-NT").outcome, 1);
  assert.equal(settled.find((r) => r.id === "test-NT").probability, 4 / 5);
  assert.deepEqual(
    extendLedger(rows, [
      { ...observed, source: cite("w18") },
      { ...observed, evaluation: { ...observed.evaluation, match: false } },
    ]),
    rows,
  );
  assert.equal(computeBrierMetrics(rows).unresolvedCount, 8);
});
test("Discovery restricts links to named publisher paths and deduplicates", () => {
  const link =
    '<a href="/au/en/our-newsroom/media-releases/latest-news/2026/a.html"><p class="cmp-teaser__content__title h5">21 December - Services</p></a>';
  const found = discover(link + link + link.replace("/au/", "https://example.org/au/"));
  assert.equal(found.length, 1);
  assert.equal(new URL(found[0].url).hostname, "www.woolworthsgroup.com.au");
});
test("Repeated evidence does not generate a new event. A revision preserves prior wording.", () => {
  const a = { incidentId: "one", source: cite("w23"), summary: "first", evaluation: { result: "Title only" } };
  const old = mergeEvents([], [a]);
  assert.deepEqual(mergeEvents(old, [a]), []);
  const b = mergeEvents(old, [{ ...a, summary: "new" }]);
  assert.equal(b[0].previous, "first");
});
test("A public visitor cannot trigger storage writes or set publisher destinations", async () => {
  const res = { setHeader() {}, end() {} };
  await handler({ url: "/api/signals?run=1", headers: {} }, res);
  assert.equal(res.statusCode, 401);
  const r = await runCascadeInvestigation({ sourceKey: "https://example.org/" });
  assert.equal(r.statusCode, 400);
});
