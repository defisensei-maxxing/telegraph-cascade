# Trust boundaries

| Input | Control | Check |
|---|---|---|
| URL and stored profile | Known case IDs, catalog selections and bounded names. Text goes into DOM text nodes. | `tools/e2e_verify.mjs` |
| Publisher and miner | Compare URL, title and statement against a separate publisher read. Discovery accepts only a constrained publisher path. | `tools/signals.test.mjs` |
| API input | Size-bounded JSON. Only configured provider endpoints and case sources receive requests. | `tools/test_api.mjs` and `tools/signals.test.mjs` |
| Replay | Project a prefix of the record before returning it to REST or MCP. | `tools/test_api.mjs` |
| Scheduled writes | Server-only cron authorisation. Conditional private Blob writes retain prior observations. | `tools/signals.test.mjs` and a repeat monitor run |
| Webhooks | Server-selected HTTPS destination. Sign the exact change set. The example endpoint uses a separate public test key. | `tools/signals.test.mjs` |
| Browser | Same-origin assets, strict CSP, no inline scripts, no framing and no remote map tiles. | `tools/e2e_verify.mjs` |

Run `bash verify.sh` to check the application. For a deployed browser check set `CASCADE_BASE` to the site origin when running `node tools/e2e_verify.mjs`.
