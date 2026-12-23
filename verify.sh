#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"

echo "[1/5] Baking seed snapshot and checking JS syntax..."
node tools/bake_seed.mjs
for f in api/*.js api/_lib/*.js public/*.js tools/*.mjs; do
  node --check "$f"
done

echo "[2/5] Running voice-gate on outward docs and copy..."
if [[ -f ../../bin/voice-gate.mjs ]]; then node ../../bin/voice-gate.mjs README.md SECURITY.md; fi
npm audit --audit-level=low

echo "[3/5] Scanning for leaked secrets, home paths or em-dashes..."
if grep -rnIE "PRIVATE_KEY|anjoman-api-key|whsec_live|/home/[^ /]+/" README.md SECURITY.md LICENSE vercel.json package.json public/ api/; then
  echo "FAIL: secret or private path detected in public files"
  exit 1
fi
if grep -rn "—" README.md SECURITY.md public/index.html public/app.js api/_lib/cascade-data.js; then
  echo "FAIL: em-dash detected"
  exit 1
fi

echo "[4/5] Running API, MCP, Brier, Zero-Lookahead Replay, Webhook HMAC and Live Telegraph Miner tests..."
node tools/test_api.mjs
node --test tools/signals.test.mjs

echo "[5/5] Running Headless Chrome E2E across 4 viewports x 2 themes x 7 routes under strict CSP..."
node tools/e2e_verify.mjs

echo "ALL VERIFY GATES GREEN"
