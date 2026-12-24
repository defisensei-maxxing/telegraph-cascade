<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/banner-dark.svg">
  <img src="docs/banner-light.svg" alt="Telegraph Cascade" width="1280">
</picture>

# Telegraph Cascade

[Open the map](https://telegraph-cascade.vercel.app/) · [Watch the walkthrough](docs/cascade-demo.mp4) · [Developer Quickstart](docs/QUICKSTART.md) · [Try it](#try-it) · [Evidence](#evidence) · [API](#api) · [Security](SECURITY.md)

![Sydney](https://img.shields.io/badge/Sydney-syd1-087d76) ![Node](https://img.shields.io/badge/Node-24-142038) ![MCP](https://img.shields.io/badge/MCP-JSON--RPC-087d76)

See how an Australian cyber incident affects your suppliers and services. Start with the report from the organisation, follow **three orders of consequences** and test how a longer interruption could affect your operations.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/cascade-live-dark.png">
  <img src="docs/cascade-live-light.png" alt="The Australian impact map with the Woolworths incident brief" width="1280">
</picture>

## Walkthrough

[Watch the 80-second live walkthrough (1080p MP4)](docs/cascade-demo.mp4) covering the Australian incident map, Autonomous Signal Pulse, dual-miner Telegraph checks, Detonate 24h/7d/30d propagation, Follow the Money ASX quotes, SOCI Act 2018 My Footprint and Brier calibration with recorded MCP receipts.

[![Telegraph Cascade live walkthrough poster](docs/cascade-demo-poster.png)](docs/cascade-demo.mp4)

## Try it

| Action | Result |
|---|---|
| Select Woolworths Group, then Suppliers & logistics | Read the supplier response and open the dated source. |
| Open Autonomous Signal Pulse in Overview | Inspect live CISA KEV advisories, core ASX quotes and Telegraph epoch and miner status. |
| Change Baseline to Worst case | Compare gross online sales at the selected horizon. Click the number for inputs. |
| Open Signal stream and Check on Telegraph | Compare a new extraction with the publisher. Expand the follow-up to see the next question. |
| Select Australia Post | See why a data breach can leave deliveries running. |
| Open Replay | Move through notices in publication order. |

## Evidence

| Surface | Interpretation |
|---|---|
| Live | Six case files assembled from public statements and dated reporting. Monitoring priority is an editorial judgement. State capitals represent regions. Curves group consequences by order. |
| Signal stream | Daily scheduled checks of the six files plus the regional supply bulletin. Discovery reads Woolworths service updates. Direct Telegraph requests carry runtime provider identities and registration state. |
| Source text matched | A separate read of the cited publisher matches the miner's URL, title and relevant text. This validates extraction of a statement, not the underlying assertion. Title-only results stay open. |
| Receipts | Seven recorded MCP calls. A receipt documents a request. Invoice and inventory requests used example inputs. |
| Scenarios | Simulations. The Woolworths illustration uses $3,575M pickup plus $5,138M delivery sales across 364 days in FY26 Australian Food. Gross channel exposure is not lost profit. Other cases show planning windows. |
| Detonate | Hypothetical cost inputs and backlog multipliers. The three disruption templates stay separate from the evidence ledger. |
| Forecast scores | Historical frequency backtest on regional supply notices. Score only resolved rows. A later complete matched bulletin can settle pending forecasts and start the next round. |
| Money | ASX quotes show per-row feed status. A peer's daily movement is context, not evidence of transferred demand. |
| Footprint | The browser retains the organisation name and sends selected regions, sectors and dependencies. A match guides follow-up. |

```mermaid
flowchart LR
  Publishers --> Monitor
  Monitor -->|Question| Miners[Telegraph miners]
  Miners --> Compare
  Publishers -->|Separate read| Compare
  Compare -->|Changed evidence| History[(Private Blob)]
  History --> Map
  History --> REST
  History --> MCP
  Compare -->|Signed changes| Receiver
```

## API

For a copy-pasteable 3-command setup covering `/api/live-feed`, Claude Desktop / Cursor MCP config, paid `*wire` and `asuraproof` escrow receipts and HMAC-SHA256 webhook verification, see [docs/QUICKSTART.md](docs/QUICKSTART.md).

Run `npm ci` with Node 24. Use `npm run dev` for the local desk at `http://127.0.0.1:4972`. `npm run build` refreshes the offline snapshot. Run `bash verify.sh` for the release checks with Chrome installed.

```bash
base=https://telegraph-cascade.vercel.app
curl -fsS "$base/api/incidents?id=au-woolworths-dc&replay_step=1"
curl -fsS "$base/api/investigate" -H 'Content-Type: application/json' \
  -d '{"incidentId":"au-woolworths-dc","follow":true}'
curl -fsS "$base/api/mcp" -H 'Content-Type: application/json' \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"cascade_signals","arguments":{}}}'
```

| Endpoint | Inputs |
|---|---|
| `GET /api/incidents` | Optional `id`, `scenario` or `replay_step` with an ID. Replay returns only the requested prefix. |
| `POST /api/investigate` | `incidentId`, optional `sourceKey` for a case notice and `follow` for one follow-up. Default `CONTENT_EXTRACTION_GENERAL`. `STOCK_PRICE_ASX_EQUITY` accepts a case ticker. |
| `GET /api/signals` | Recent checks, previous readings and calibration. Page with `offset` from `nextOffset`. |
| `GET /api/live-feed` | Edge-cached (`s-maxage=300`) live CISA KEV advisories, core ASX quotes and Telegraph epoch and specialist miner status. Also exposed via MCP tool `cascade_live_pulse`. |
| `POST /api/footprint` | `states`, `sociSectors` and `dependencies` arrays using the catalog in `/api/incidents`. |
| `POST /api/detonate` | `targetId`, `durationHours` (24, 168 or 720) and optional `customOrg`. |
| `GET /api/market` | Watchlist, issuer context and saved quotes on feed failure. |
| `GET /api/mcp` | Tool schemas. Send `initialize`, `tools/list` or `tools/call` over JSON-RPC POST. |
| `POST /api/webhooks` | Signed demonstration payload for `incidentId`. |

### Monitoring

Vercel schedules `/api/signals?run=1` in the 05:00 UTC hour. Link a private Blob store and set `CRON_SECRET` in the host. To receive changes, configure `CASCADE_WEBHOOK_URL` and `CASCADE_WEBHOOK_SECRET` on the server. Check `X-Cascade-Signature-256` against `sha256=` plus the HMAC-SHA256 hex digest of the raw POST body. Deduplicate by event version. The sample key is for the preview endpoint only.

### Project layout

`public/` contains the desk, map layers and saved receipts. `api/_lib/` holds dated records, replay, history and models. `tools/` contains the atlas generator, snapshot builder and browser checks. See [data sources](DATA-SOURCES.md) for terms and methodology.

### Roadmap

Expand bulletin discovery to additional publishers and collect issuer-specific price histories around each disclosure.

### Licence

[Source-Available No-Derivatives](LICENSE) · `LicenseRef-zkasuran-SAND-1.0`. Third-party components retain their terms.
