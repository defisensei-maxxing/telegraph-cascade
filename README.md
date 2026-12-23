<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/banner-dark.svg">
  <img src="docs/banner-light.svg" alt="Telegraph Cascade Australian cyber-impact intelligence banner" width="1280" height="400">
</picture>

# Telegraph Cascade

**Trace how Australian cyber incidents propagate across supply chains, critical infrastructure and ASX markets before downstream disruption hits your operations.**

![Region syd1](https://img.shields.io/badge/Vercel_Region-syd1_(Sydney)-0b7285)
![Telegraph Powered](https://img.shields.io/badge/Intelligence-Telegraph_Miners_%2B_MCP-0f766e)
![CSP Strict](https://img.shields.io/badge/CSP-script--src_'self'-1e293b)
![License](https://img.shields.io/badge/License-Source_Available_No_Derivatives-334155)

[Live App](https://telegraph-cascade.vercel.app) · [Command Desk](#what-you-get) · [Architecture](#how-it-works) · [Try in 60 Seconds](#try-it-in-60-seconds) · [Real vs Simulated Scope](#real-versus-simulated-scope) · [MCP and API](#agent-and-enterprise-api) · [Security](#security-and-release-gate) · [Roadmap](#roadmap)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/cascade-live-dark.png">
  <img src="docs/cascade-live-light.png" alt="Telegraph Cascade live interactive Australia incident map" width="1280">
</picture>

Telegraph Cascade turns isolated Australian cyber-incident alerts into continuously verified multi-order operational and economic intelligence. Operators select any active Australian incident or infrastructure hub on the map to inspect first, second and third-order consequences, stress-test best and worst-case scenarios without altering confirmed facts, verify live specialist Miner evidence from Sydney (`syd1`), audit historical forecast Brier scores and filter exposure across their Australian states and SOCI Act 2018 sectors.

## What You Get

| Capability | What the Operator or Agent Gets |
|---|---|
| **Interactive Australia Command Map** | Clickable mainland and Tasmania map across 10 hubs (`SYD`, `MEL`, `BNE`, `SUN`, `GVB`, `CBR`, `PER`, `ADL`, `HBA`, `DRW`) with 1st, 2nd and 3rd order consequence arcs. |
| **Multi-Order Consequence Graph** | Traces retail EDI outages to QLD/VIC growers, NHVR refrigerated linehaul detention, companion chilled basket drag and displaced spend. |
| **Scenario Stress-Testing** | Toggle `Best Case`, `Baseline` and `Worst Case` projections while keeping `CONFIRMED_FACT` observations locked. |
| **Follow the Money (Live ASX)** | Live ASX quotes (`WOW.AX`, `COL.AX`, `NAB.AX`, `CBA.AX`, `WES.AX`, `TLS.AX`, `NXT.AX`, `QUB.AX`) alongside Optus, Medibank and DP World Australia benchmarks. |
| **Detonate and Zero-Lookahead Replay** | Simulate `24h`, `7d` and `30d` outages on AWS Sydney (`ap-southeast-2`) or Port of Melbourne (`AUMEL`) and scrub historical checkpoints with post-cutoff data locked out. |
| **My Footprint (SOCI Act 2018)** | Filter direct and indirect exposure across Australian states, 8 SOCI Act sectors and shared cloud, EDI and payment dependencies. |
| **Brier Calibration and Provenance** | Separate Finding Reliability from Future Event Probability, inspect paid Telegraph MCP `receipt_hash` proofs and score resolved forecasts via `BS = mean((p - o)^2)`. |
| **Agent Parity (`/api/mcp`)** | JSON-RPC 2.0 Model Context Protocol server, REST endpoints and `HMAC-SHA256` signed Material-Delta webhooks. |

## How It Works

```mermaid
flowchart LR
  Signal["Incident or Dependency Change"] --> Desk["Cascade Investigation Engine (syd1)"]
  Desk -->|Specialist Query| Miners["Live Telegraph Miners (AsuraProof / Part 2)"]
  Miners -->|Scored by| Eval["Canonical MiniCheck-512 WASM Evaluators"]
  Desk -->|Live Quote Read| ASX["ASX Market Feed"]
  Eval --> Graph["Multi-Order Graph + Scenario + Brier Ledger"]
  ASX --> Graph
  Graph --> UI["Interactive AU Web Desk (Light / Dark)"]
  Graph --> MCP["External Agents (/api/mcp + Signed Webhooks)"]
```

```mermaid
sequenceDiagram
  participant User as Operator or Enterprise Agent
  participant Cascade as Telegraph Cascade (/api/investigate)
  participant Miner as Sydney Specialist Miner (syd1)
  participant Node as Telegraph Devnode (/api/epoch)
  User->>Cascade: Select consequence branch or call MCP tool
  Cascade->>Miner: Live Intent query (22s timeout)
  Cascade->>Node: Read active settlement epoch
  Miner-->>Cascade: Structured answer + primary source evidence
  Cascade-->>User: Provenance + Material Delta + Autonomous Next-Hop Questions
```

## Try It in 60 Seconds

```bash
# 1. Inspect active Australian incidents and Brier calibration metrics
curl -sS https://telegraph-cascade.vercel.app/api/incidents | jq '{platform, brier: .calibration.metrics, count: (.incidents | length)}'

# 2. Trigger a live Sydney Telegraph specialist Miner investigation with next-hop generation
curl -sS -X POST https://telegraph-cascade.vercel.app/api/investigate \
  -H "Content-Type: application/json" \
  -d '{"incidentId":"au-woolworths-dc","intent":"API_HEALTH_CHECK_GENERAL","question":"Check live API health and latency of https://www.woolworths.com.au."}' | jq '.provenance, .autonomousFollowUpQuestions'

# 3. Call Cascade over Model Context Protocol (JSON-RPC 2.0) as an autonomous agent
curl -sS -X POST https://telegraph-cascade.vercel.app/api/mcp \
  -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"cascade_detonate","arguments":{"targetId":"sim-port-mel","durationHours":168}}}' | jq .
```

## Real Versus Simulated Scope

| Surface | Mode | Backing Source |
|---|---|---|
| `/api/investigate` | **Live** | Executes real HTTP calls in Sydney (`syd1`) against active registered Telegraph Miners (`#6481`, `#6851`, `#6913`, `#6936`..`#6975`) and reads the live node epoch. |
| `cascade-mcp-receipts.json` | **Live Settled** | Paid Telegraph MCP escrow calls (`telegraph_ask_miner`) carrying on-node cryptographic `receipt_hash` values. |
| `/api/market` | **Live** | Queries ASX Markit company header feeds for 8 Australian equities with baked snapshot fallback. |
| `/api/detonate` | **Simulation (`demo · simulation`)** | Deterministic 24h, 7d and 30d infrastructure propagation engine isolated from Live state and Brier scoring. |

## Agent and Enterprise API

- `GET /api/incidents` (`?id=<slug>&scenario=best|baseline|worst&replay_step=0..3`)
- `POST /api/investigate` (`{ incidentId, intent, question }`)
- `POST /api/detonate` (`{ targetId, durationHours, customOrg }`)
- `POST /api/footprint` (`{ orgName, states, sociSectors, dependencies }`)
- `GET /api/market`
- `POST /api/mcp` (`initialize`, `tools/list`, `tools/call`)
- `POST /api/webhooks` (`HMAC-SHA256` signed `cascade.incident.material_delta` payloads)

## Security and Release Gate

Run the full release gate locally before any deployment:

```bash
bash verify.sh
```

`verify.sh` checks JavaScript syntax across every module, runs the house voice gate (`0` violations), scans for secrets or `.hq/` leaks, validates all 7 serverless endpoints including zero-lookahead replay and Brier math and runs headless browser checks across mobile and desktop viewports in light and dark themes under strict `script-src 'self'` CSP. See [SECURITY.md](SECURITY.md) for the full threat model.

## Roadmap

1. Expand automated Australian CERT / ACSC advisory ingestion into hourly scheduled Signal Stream triggers.
2. Add multi-miner LIS consensus diffing across competing top-3 ranked providers per Intent.
3. Add persistent tenant webhook delivery queues with exponential retry backoff.

## License

Source-available, no-derivatives. See [LICENSE](LICENSE).
