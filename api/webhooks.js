// SPDX-License-Identifier: Apache-2.0
import crypto from "node:crypto";
import { INCIDENTS } from "./_lib/cascade-data.js";
import { input, send } from "./_lib/io.js";

export default async function handler(req, res) {
  res.setHeader("content-type", "application/json; charset=utf-8");
  res.setHeader("cache-control", "no-store");

  let body = {};
  if (req.method === "POST") {
    try {
      body = await input(req);
    } catch {
      return send(res, { ok: false, error: "Invalid request" }, 400);
    }
  }

  const inc = INCIDENTS.find((x) => x.id === (body.incidentId ?? INCIDENTS[0].id));
  if (!inc) return send(res, { ok: false, error: "Unknown incident" }, 400);
  const eventPayload = {
    event: "cascade.incident.material_delta",
    eventId: `evt_${crypto.randomBytes(6).toString("hex")}`,
    emittedAt: new Date().toISOString(),
    incidentId: inc.id,
    organisation: inc.organisation,
    severity: inc.severity,
    status: inc.status,
    affectedStates: inc.affectedStates,
    sociSectors: inc.sociSectors,
    whatChanged: inc.whatChanged,
    simulation: inc.scenarios.baseline,
  };

  const signingPreviewSecret = "whsec_cascade_demo_verifier_v1";
  const bodyStr = JSON.stringify(eventPayload);
  const signature = "sha256=" + crypto.createHmac("sha256", signingPreviewSecret).update(bodyStr).digest("hex");

  res.statusCode = 200;
  res.end(
    JSON.stringify({
      ok: true,
      webhookSpec: {
        headerSignature: "X-Cascade-Signature-256",
        algorithm: "HMAC-SHA256",
        events: ["cascade.incident.material_delta"],
      },
      sampleSignedDelivery: {
        headers: {
          "Content-Type": "application/json",
          "X-Cascade-Event": "cascade.incident.material_delta",
          "X-Cascade-Signature-256": signature,
        },
        payload: eventPayload,
      },
    }),
  );
}
