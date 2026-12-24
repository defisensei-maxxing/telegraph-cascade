# Telegraph Cascade Developer Quickstart

Three copy-pasteable commands to query live Australian cyber-impact telemetry, connect any MCP client to Telegraph Cascade and invoke specialist Telegraph miners with cryptographic receipts and HMAC-SHA256 webhooks.

## 1. Query the Live Autonomous Signal Pulse

Fetch the edge-cached (`s-maxage=300`) live feed combining CISA Known Exploited Vulnerabilities (KEV) advisories mapped to Australian SOCI Act sectors, core ASX market quotes (`WOW`, `NAB`, `WES`, `TLS` and `CBA`) and live Telegraph devnode epoch and specialist miner status:

```bash
curl -fsS https://telegraph-cascade.vercel.app/api/live-feed | jq '{
  epoch: .telegraph.epoch,
  activeMiners: .telegraph.activeMiners,
  kevSample: .kev.items[0] | {cveId, vendor, product, sociRelevance},
  asxQuotes: (.market.quotes | map({ticker, price, status}))
}'
```

## 2. Connect Claude Desktop, Cursor or Any MCP Client

Telegraph Cascade exposes an 8-tool JSON-RPC 2.0 Model Context Protocol endpoint at `https://telegraph-cascade.vercel.app/api/mcp`.

### Claude Desktop / Cursor MCP config

Add this server block to your MCP client configuration (`claude_desktop_config.json` or `.cursor/mcp.json`):

```json
{
  "mcpServers": {
    "telegraph-cascade": {
      "url": "https://telegraph-cascade.vercel.app/api/mcp"
    }
  }
}
```

### Verify with curl (`tools/list`, `cascade_live_pulse` and `cascade_investigate`)

```bash
# List all 8 MCP tools
curl -fsS https://telegraph-cascade.vercel.app/api/mcp \
  -H 'Content-Type: application/json' \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list","params":{}}' | jq '.result.tools[].name'

# Call cascade_live_pulse for live CISA KEV, ASX and Telegraph epoch status
curl -fsS https://telegraph-cascade.vercel.app/api/mcp \
  -H 'Content-Type: application/json' \
  -d '{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"cascade_live_pulse","arguments":{}}}' | jq '.result'

# Call cascade_investigate to run dual-miner Telegraph checks with one automatic follow-up
curl -fsS https://telegraph-cascade.vercel.app/api/mcp \
  -H 'Content-Type: application/json' \
  -d '{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"cascade_investigate","arguments":{"incidentId":"au-woolworths-dc","follow":true}}}' | jq '.result'
```

## 3. Call Specialist Miners over Telegraph MCP Escrow & Verify Webhooks

### Paid `$0.01` USDC escrow call via `@telegraphprotocol/mcp`

Any agent can route paid queries directly to our `*wire` and `asuraproof` specialist miners across all 137 Telegraph Intents using the official Telegraph MCP server. Each settled call returns a verifiable on-node `receipt_hash` for `$0.01` USDC:

```bash
npx -y @telegraphprotocol/mcp@latest
```

Once configured with your Telegraph wallet key and Sepolia USDC escrow balance, invoke a specialist miner (for example `asuraproof-asx-equity` or `asuraproof-uptime-probe`) through `ask_telegraph` and inspect the returned `receipt_hash` against `https://devnode.telegraphprotocol.com`. You can also test our live Sydney routes without a wallet at [asuratgthings.vercel.app](https://asuratgthings.vercel.app/#playground).

### Verify HMAC-SHA256 Material-Delta Webhooks

Request a signed preview delivery from `/api/webhooks` and verify `X-Cascade-Signature-256` against the raw JSON payload:

```bash
node -e '
const crypto = require("node:crypto");
(async () => {
  const res = await fetch("https://telegraph-cascade.vercel.app/api/webhooks", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ incidentId: "au-woolworths-dc" })
  });
  const data = await res.json();
  const raw = JSON.stringify(data.sampleSignedDelivery.payload);
  const sig = data.sampleSignedDelivery.headers["X-Cascade-Signature-256"];
  const expected = "sha256=" + crypto.createHmac("sha256", "whsec_cascade_demo_verifier_v1").update(raw).digest("hex");
  const valid = crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected));
  console.log({ event: data.sampleSignedDelivery.payload.event, valid, sig });
})();
'
```

In production, set `CASCADE_WEBHOOK_URL` and `CASCADE_WEBHOOK_SECRET` on your host and replace `"whsec_cascade_demo_verifier_v1"` with your own secret. Always compute the HMAC digest over the raw HTTP request body bytes before parsing JSON.
