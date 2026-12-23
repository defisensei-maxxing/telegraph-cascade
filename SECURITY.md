# Security Architecture and Threat Model

Telegraph Cascade is hardened for enterprise and government review across client rendering, upstream Telegraph Miner execution and external agent MCP access.

## Trust Boundaries

1. **Browser Client (`public/`)**: Untrusted `localStorage` and URL route parameters.
2. **Serverless Edge/Node API (`api/`, `syd1`)**: Untrusted JSON request bodies, query strings and external network responses from specialist Miners and market feeds.
3. **Upstream Intelligence Providers**: Live Telegraph Miners (`asuraproof.vercel.app`, `official-sanctions-screen.vercel.app`), `devnode.telegraphprotocol.com` and ASX market endpoints.

## Controls Verified by `verify.sh`

- **Strict Content Security Policy**: `default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self' https://devnode.telegraphprotocol.com; img-src 'self' data:; font-src 'self' data:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'; object-src 'none'`. Zero inline scripts and zero inline `style=` attributes exist in HTML.
- **Clickjacking and MIME Hardening**: `frame-ancestors 'none'`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, HSTS and a deny-all `Permissions-Policy`, backed by a client frame-bust guard in `/theme-init.js`.
- **XSS-Free DOM Construction**: Every UI element and SVG map node is constructed through `document.createElement`, `document.createElementNS` and `.textContent`. Dynamic meter widths are set via CSSOM `style.setProperty('--pct', ...)`.
- **Bounded Upstream Execution**: `/api/investigate` allowlists exact Telegraph Intent keys and Miner origins, enforces a 1,200-character question cap and wraps upstream fetches in `AbortController` timeouts (22s max).
- **Epistemic Isolation**: Simulated disruptions (`/api/detonate`) carry an explicit `simulation: true` flag and `demo · simulation` badge and never mutate Live incident state or the Brier calibration ledger.
- **Credential Hygiene**: Zero API keys or private keys exist in repository files, environment variables on the static client or command-line arguments.
