# Cascade: status, plan to 25 December and builder requests

Written to paste into the Cascade thread. Everything below can be checked in the repository and on the live map.

## Where the product stands against the brief

| Brief | Status | Where |
|---|---|---|
| 4.1 Interactive map | Done. Full-screen map with floating panels on every device, select, hover path, search, layouts by location or by order | `/live`, `public/stage.js` |
| 4.2 Multi-order consequences | Working, depth limited by evidence. Woolworths reaches 2nd order (Inghams to wholesale customers and the poultry sector, investor reaction); Home Affairs and NAB reach 3rd | `api/_lib/cascade.js` |
| 4.3 Shared infrastructure | Done. Providers seen in public DNS, labelled as exposure | Providers layer |
| 4.4 Scenarios | Done for Live (which unconfirmed consequences count, a sourced weekly rate where one exists) and Detonate (spread, timing, assumptions). Probabilities only where scored | Brief, Detonate |
| 4.5 Follow the money | Losses, displaced demand, investor reaction relative to the index, all sourced. No netting of losses and gains | `/money` |
| 4.6 Continuous autonomous intelligence | Questions generated from findings, leads checked against disclosures, scheduled cycle with discovery, versions and change sets | `cycle.js`, `discover.js` |
| 4.7 Questions, verification, provenance | Every finding has its question, evidence, verification and the call (miner, transport, latency, epoch, receipt when paid) | Inspector, API |
| 4.8 Live, Detonate, Replay | Done. Replay recomputes status, money and investor reaction as of the day | Timeline |
| 4.9 Evaluation | Brier scores for the regional backtest; Detonate lags are reference observations, not scored | `/calibration` |
| 4.10 My Footprint | Routes by named counterparties, shared providers, regions and industries, drawn to a "You" node | `/footprint` |
| 4.11 Humans and agents | REST, SSE, 16 MCP tools, signed webhooks, same data as the map | `/developers` |
| 6 Telegraph | Direct miner requests through the node (escrow) or Anjoman key. Needs a funded key in the host | `api/_lib/telegraph.js` |
| 12 Quality | No figure, link or location without a source; leads never become nodes without a primary source; failures and unknowns shown | Tests in `tools/` |

## Plan for the remaining time

1. **Route through Telegraph in production.** Set `TELEGRAPH_PRIVATE_KEY` (funded Sepolia escrow) or `TELEGRAPH_API_KEY` in Vercel, run the cycle once, and re-bake the snapshots so every call shows `telegraph-escrow` with receipts. Needs: escrow funds or an Anjoman key from the Telegraph team.
2. **Link private Blob storage** so versions, history and discovered incidents persist between runs, and set the webhook receiver.
3. **Deepen the chain** as soon as builders publish more relationships (requests below). The engine already follows any new organisation it is given; no code change is needed for more data.
4. **Discovery to investigation.** Praemium (ASX: PPS) disclosed a security incident on 24 December. The cycle will pick it up as a candidate and run a cascade; show that end to end in the demo.
5. **Demo script** for the enterprise representative, following the 15 points in section 11 of the brief.

## What I need from builders

Each request names the intent so it can be served by any miner, not only the builder named.

**Osuwon Footing (ace-coderr), #7039.** The engine already follows your links to the end of each chain and re-queries confirmed organisations. More links means a longer, verified cascade. Requested: links for Coles, Inghams' own customers and growers, Endeavour Group, Metcash, KMD Brands, Beacon Lighting and the Yotpo shops; Australian freight, cold-chain and port operators. Please keep the quote, URL and document date per link, which Cascade shows verbatim.

**Spillway, #7083.** Spending-shift records work very well for Woolworths. Requested: the same for Yotpo's shops, Bunnings, NAB and Australia Post, and category detail where published (fresh produce, poultry).

**AdversarialEval, `asx-announcements` #7054 (pending).** Cascade uses it for every listed company in a cascade and for discovery. Requested: validation so the node can route it, and the direct `announcements.asx.com.au` PDF link alongside the `displayAnnouncement` link.

**Truvian, `truvian-asx-price` #7052 (pending) and headlines #7065.** Requested: validation of #7052, and an `as_of` date for closes so investor reaction can move off public data and onto Telegraph.

**Countersign, `countersign-intel` #6762.** Requested: `as_of` behaviour documented for replay, and stable publisher URLs instead of aggregator links where possible.

**Sensei, `sensei-disruption-cost` #7040.** Contract results work in Detonate. Requested: regulator duties (SOCI, Privacy Act NDB, APRA CPS 234) from incident facts alone, without contract terms, so every cascade can show them.

**Anyone, new capabilities:**

| Missing capability | Suggested intent | Why Cascade needs it |
|---|---|---|
| ASX price history around a date | `STOCK_PRICE_ASX_EQUITY` with `as_of`, or a new event-study intent | Investor reaction through Telegraph |
| Port, freight and cold-chain dependencies for Australian terminals | `LIVE_PORT_CONGESTION_GENERAL`, `SHIPMENT_DELAY_RISK_GENERAL` | Port of Melbourne detonation has no evidence today |
| Product co-purchase and substitution (basket) data | `RESEARCH_QUERY_GENERAL` speciality | The strawberry question in the brief |
| Disclosed counterparties from annual reports and AusTender | `B2B_IDENTITY_ENRICHMENT_GENERAL` | More documented links at every depth |

## How to plug a miner into Cascade

Add one entry to `MINERS` in `api/_lib/capabilities.js` (id, slug, intent, endpoint, method) and a normaliser that turns the answer into nodes, links and evidence (quote, URL, publication date). The investigation, map, replay, API and MCP pick it up without further changes. Send me the miner id and an example response and I will wire it in.
