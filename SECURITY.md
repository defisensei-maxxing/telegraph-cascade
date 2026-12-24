# Trust boundaries

| Input | Control | Check |
|---|---|---|
| Miner answers | Treated as data. Normalisers read documented fields only; text goes into DOM text nodes; long fields are cut. A miner can add a lead, never a node, unless a primary source confirms it. | `tools/cascade.test.mjs` |
| Telegraph credentials | `TELEGRAPH_PRIVATE_KEY` or `TELEGRAPH_API_KEY` in host settings only, never in a request or response. The escrow signature authorises one ask and cannot move funds. Per-ask and daily spending caps (`CASCADE_MAX_ASK_USD`, `CASCADE_DAILY_LIMIT_USD`). | `tools/telegraph.test.mjs` |
| Transport labelling | Every call records how it travelled. A refused Telegraph payment fails visibly; only miners the node cannot route yet fall back to their registered endpoint, with the reason. | `tools/telegraph.test.mjs` |
| URLs and ids | Incident ids, dates and versions are pattern-checked. Outbound requests go only to registered miner endpoints, the Telegraph node, Wikidata, the ASX and the price source, with redirects refused and bodies size-bounded. | `tools/test_api.mjs` |
| Detonate contract text | Optional, user supplied, at most 2,000 characters, sent to the obligations miner only when entered. Do not paste confidential terms into a public deployment. | `api/detonate.js` |
| Footprint | The organisation name stays in the browser. Domain, supplier and region names are sent; the domain is read from public DNS only. | `tools/e2e_verify.mjs` |
| Replay | `as_of` projections drop later findings, statuses, money and prices before they reach the map, REST or MCP. | `tools/cascade.test.mjs`, `tools/test_api.mjs` |
| Scheduled writes | Cron authorisation with `CRON_SECRET`; private Blob storage; every version kept. | `tools/signals.test.mjs` |
| Webhooks | Server-configured HTTPS destination, HMAC-SHA256 over the exact body, no redirects. | `tools/test_api.mjs` |
| Browser | Same-origin assets, strict CSP, no inline scripts, no framing, no remote map tiles. | `tools/e2e_verify.mjs` |

Report a vulnerability privately to the repository owner through GitHub. Run `bash verify.sh` before a release.
