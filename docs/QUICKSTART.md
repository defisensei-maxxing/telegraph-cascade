# Telegraph Cascade developer quickstart

## 1. Read a cascade

```bash
base=https://telegraph-cascade.vercel.app
curl -s "$base/api/cascade" | jq '.incidents[] | {id, organisation, version, nodes: .stats.nodes, depth: .stats.depth}'
curl -s "$base/api/cascade?id=au-woolworths-dc" | jq '.nodes[] | select(.depth == 1) | {name, status, money}'
curl -s "$base/api/cascade?id=au-woolworths-dc&as_of=2026-12-12" | jq '.stats'   # only what was published by then
```

Each node has `status` (confirmed, stated, estimated, documented, observed), `depth` (order of consequence), `money` (amount, basis, source), `timeline` and `open` questions. Each finding has its `questionId`, `evidence` (quote, URL, date), `verification` and `callId`. Each call records the miner, transport, latency, epoch and receipt.

## 2. Watch an investigation run

```bash
curl -N "$base/api/cascade?id=au-woolworths-dc&live=1"
```

Events: `question`, `call`, `node`, `node-update`, `link`, `finding`, `verification`, then `result` with the full graph and what changed since the previous version.

## 3. Connect an agent over MCP

```json
{ "mcpServers": { "telegraph-cascade": { "url": "https://telegraph-cascade.vercel.app/api/mcp" } } }
```

```bash
curl -s "$base/api/mcp" -H 'content-type: application/json' \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"cascade_trace","arguments":{"incidentId":"au-woolworths-dc","nodeId":"org:inghams"}}}' | jq -r '.result.content[0].text'
```

Useful tools: `cascade_get_cascade`, `cascade_trace`, `cascade_footprint`, `cascade_detonate`, `cascade_run_investigation`, `cascade_history`, `cascade_capabilities`.

## 4. Receive changes

Set `CASCADE_WEBHOOK_URL` (https) and `CASCADE_WEBHOOK_SECRET`. Verify each delivery before parsing:

```js
import crypto from "node:crypto";
const expected = "sha256=" + crypto.createHmac("sha256", process.env.CASCADE_WEBHOOK_SECRET).update(rawBody).digest("hex");
const valid = crypto.timingSafeEqual(Buffer.from(req.headers["x-cascade-signature-256"]), Buffer.from(expected));
```

## 5. Route through Telegraph

Set one of these in the host, then trigger `/api/signals?run=1` with `Authorization: Bearer $CRON_SECRET`:

| Variable | Effect |
|---|---|
| `TELEGRAPH_PRIVATE_KEY` | Direct miner requests through the node, paid from that wallet's Telegraph escrow (fund it with `npx -y @telegraphprotocol/telegraph-protocol-mcp fund`) |
| `TELEGRAPH_API_KEY` | Direct miner requests through the Anjoman account |
| `CASCADE_MAX_ASK_USD`, `CASCADE_DAILY_LIMIT_USD` | Spending caps (defaults 0.05 and 2) |
| `CASCADE_ALLOW_DIRECT=0` | Refuse to call miner endpoints without Telegraph |
