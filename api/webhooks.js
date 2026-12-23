import crypto from "node:crypto";
import { INCIDENTS } from "./_lib/cascade-data.js";

export default async function handler(req, res) {
  res.setHeader("content-type", "application/json; charset=utf-8");
  res.setHeader("cache-control", "no-store");

  let body = {};
  if (req.method === "POST") {
    try {
      const chunks = [];
      for await (const ch of req) chunks.push(ch);
      body = JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}");
    } catch {
      body = {};
    }
  }

  const incidentId = String(body.incidentId || "au-woolworths-dc").slice(0, 40);
  const inc = INCIDENTS.find((x) => x.id === incidentId) || INCIDENTS[0];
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
    baselineExposureAudM: inc.scenarios.baseline.revenueExposedAudM
  };

  const signingPreviewSecret = "whsec_cascade_demo_verifier_v1";
  const bodyStr = JSON.stringify(eventPayload);
  const signature = "sha256=" + crypto.createHmac("sha256", signingPreviewSecret).update(bodyStr).digest("hex");

  res.statusCode = 200;
  res.end(JSON.stringify({
    ok: true,
    webhookSpec: {
      headerSignature: "X-Cascade-Signature-256",
      algorithm: "HMAC-SHA256",
      events: ["cascade.incident.opened", "cascade.incident.material_delta", "cascade.prediction.resolved", "cascade.footprint.alert"]
    },
    sampleSignedDelivery: {
      headers: {
        "Content-Type": "application/json",
        "X-Cascade-Event": "cascade.incident.material_delta",
        "X-Cascade-Signature-256": signature
      },
      payload: eventPayload
    }
  }));
}
