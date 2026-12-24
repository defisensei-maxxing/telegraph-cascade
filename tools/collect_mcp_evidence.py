#!/usr/bin/env python3
# SPDX-License-Identifier: Apache-2.0
"""Execute real paid Telegraph MCP escrow investigations across the 8 Australian Cascade incidents and live ASX quotes."""
import json
import os
import select
import subprocess
import time
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "public" / "data" / "cascade-mcp-receipts.json"
LOCAL_MCP = os.path.expanduser("~/.telegraph/run-mcp.sh")

INVESTIGATIONS = [
    {
        "incident_id": "au-woolworths-dc",
        "hop": 1,
        "role": "Infrastructure & API Health Verification",
        "miner": "live-api-health-verifier",
        "intent": "API_HEALTH_CHECK_GENERAL",
        "question": "Check live API health, HTTP status code and response latency of https://www.woolworths.com.au.",
    },
    {
        "incident_id": "au-woolworths-dc",
        "hop": 2,
        "role": "Cold-Chain Corridor Delay Risk",
        "miner": "asuraproof-delay-risk",
        "intent": "SHIPMENT_DELAY_RISK_GENERAL",
        "question": "Assess refrigerated freight delay risk on the Brisbane to Melbourne east-coast grocery distribution corridor during warehouse ordering backlog.",
    },
    {
        "incident_id": "au-yotpo-retail",
        "hop": 1,
        "role": "Third-Party SaaS DNS & Domain Security",
        "miner": "0-email-spf-dmarc-doh",
        "intent": "EMAIL_SECURITY_GENERAL",
        "question": "Verify live SPF and DMARC DNS authentication posture for yotpo.com.",
    },
    {
        "incident_id": "au-yotpo-retail",
        "hop": 2,
        "role": "Supply-Chain Advisory & Package Triage",
        "miner": "asuraproof-vuln-triage",
        "intent": "VULNERABILITY_TRIAGE_GENERAL",
        "question": "Triage CVE-2024-3094 with NVD CVSS v3.1, FIRST EPSS exploitation probability and CISA KEV status for third-party supply chain risk.",
    },
    {
        "incident_id": "au-home-affairs",
        "hop": 1,
        "role": "Government Border Portal Availability",
        "miner": "asuraproof-uptime-probe",
        "intent": "SERVER_UPTIME_MONITOR_GENERAL",
        "question": "Check live server availability, TLS reachability and latency of https://immi.homeaffairs.gov.au.",
    },
    {
        "incident_id": "au-home-affairs",
        "hop": 2,
        "role": "Seaport Customs & Vessel Congestion",
        "miner": "portwatch-congestion-live",
        "intent": "LIVE_PORT_CONGESTION_GENERAL",
        "question": "Assess current container port congestion and marine conditions for Port of Melbourne and Sydney Port Botany.",
    },
    {
        "incident_id": "au-auspost-edi",
        "hop": 1,
        "role": "Carrier Network & Regional Serviceability",
        "miner": "0-dns-doh-resolver",
        "intent": "DNS_RECORD_LOOKUP_GENERAL",
        "question": "Does auspost.com.au publish authoritative MX and TXT records in DNS?",
    },
    {
        "incident_id": "au-auspost-edi",
        "hop": 2,
        "role": "Committed Parcel Delivery Window Audit",
        "miner": "delivery-window-verifier",
        "intent": "DELIVERY_WINDOW_VERIFY_GENERAL",
        "question": "For carrier Australia Post on route Sydney to Brisbane, verify whether scan 2026-12-22T07:45:00Z met committed cold-chain medical window 2026-12-22T02:00:00Z to 2026-12-22T06:00:00Z.",
    },
    {
        "incident_id": "au-nab-settlement",
        "hop": 1,
        "role": "Banking Gateway & TLS Posture",
        "miner": "0-threatfeed-url-safe",
        "intent": "URL_SAFE_GENERAL",
        "question": "Verify URL safety and domain reputation of https://www.nab.com.au.",
    },
    {
        "incident_id": "au-nab-settlement",
        "hop": 2,
        "role": "B2B Subledger & Three-Way Settlement Hold",
        "miner": "asuraproof-ledger-match",
        "intent": "INVOICE_LEDGER_RECONCILE_GENERAL",
        "question": "Reconcile delayed settlement batch INV-AU-904 (200 units @ $180.00, total $36,000.00) against PO-7712 (200 units @ $180.00, total $36,000.00) and GRN-819 (195 units received, total $35,100.00).",
    },
    {
        "incident_id": "au-bunnings-trade",
        "hop": 1,
        "role": "Multi-Depot Trade Inventory ATP",
        "miner": "warehouse-bin-auditor",
        "intent": "WAREHOUSE_INVENTORY_GENERAL",
        "question": "How many units of structural timber SKU TMB-902 are available to promise in Melbourne Dandenong depot: bin D1 holds 340 units, bin D2 holds 210 units, allocated: 480, reorder point: 120, target par: 800?",
    },
    {
        "incident_id": "au-bunnings-trade",
        "hop": 2,
        "role": "Macro Construction & Australian Unemployment Context",
        "miner": "asuraproof-macro-stat",
        "intent": "MACRO_ECONOMIC_INDICATOR_GENERAL",
        "question": "What was Australia's GDP growth or unemployment rate in 2023 according to World Bank Open Data?",
    },
    {
        "incident_id": "au-woolworths-dc",
        "hop": 3,
        "role": "ASX Equity Consolidated Quote",
        "miner": "asuraproof-asx-equity",
        "intent": "STOCK_PRICE_ASX_EQUITY",
        "question": "What is the current ASX share price in AUD for WOW?",
    },
    {
        "incident_id": "au-auspost-edi",
        "hop": 3,
        "role": "Interstate Express Parcel Rate & ETA",
        "miner": "asuraproof-express-rate-eta",
        "intent": "SHIP_RATE_ETA_GENERAL",
        "question": "Quote express parcel shipping rate and ETA from Sydney NSW 2000 to Brisbane QLD 4000 for a 5 kg parcel (35x25x20 cm).",
    },
    {
        "incident_id": "au-afg-2026-12-23",
        "hop": 1,
        "role": "ASX Equity Consolidated Quote",
        "miner": "asuraproof-asx-equity",
        "intent": "STOCK_PRICE_ASX_EQUITY",
        "question": "What is the current ASX share price in AUD for AFG?",
    },
    {
        "incident_id": "au-afg-2026-12-23",
        "hop": 2,
        "role": "ACSC-Aligned Cyber IOC & KEV Triage",
        "miner": "asuraproof-au-cyber-ioc",
        "intent": "THREAT_INTELLIGENCE_INDICATOR",
        "question": "Evaluate threat intelligence and CISA KEV status for CVE-2024-3400.",
    },
    {
        "incident_id": "au-pps-2026-12-24",
        "hop": 1,
        "role": "ASX Equity Consolidated Quote",
        "miner": "asuraproof-asx-equity",
        "intent": "STOCK_PRICE_ASX_EQUITY",
        "question": "What is the current ASX share price in AUD for PPS?",
    },
    {
        "incident_id": "au-pps-2026-12-24",
        "hop": 2,
        "role": "ACSC-Aligned Cyber IOC & KEV Triage",
        "miner": "asuraproof-au-cyber-ioc",
        "intent": "THREAT_INTELLIGENCE_INDICATOR",
        "question": "Evaluate threat intelligence and CISA KEV status for CVE-2024-21887.",
    },
]

ASX_TICKERS = [
    ("WOW", "Woolworths Group Ltd", "Food & Grocery Retail"),
    ("COL", "Coles Group Ltd", "Food & Grocery Retail"),
    ("NAB", "National Australia Bank Ltd", "Banking & Payment Rails"),
    ("CBA", "Commonwealth Bank of Australia", "Banking & Payment Rails"),
    ("WES", "Wesfarmers Ltd (Bunnings)", "Hardware, Trade & Industrial"),
    ("TLS", "Telstra Group Ltd", "Telecommunications & Sovereign Fibre"),
    ("NXT", "NEXTDC Ltd", "Sovereign Data Centres (AU)"),
    ("QUB", "Qube Holdings Ltd", "Ports, Intermodal & Bulk Logistics"),
    ("AFG", "Australian Finance Group Ltd", "Financial Services & Lending"),
    ("PPS", "Praemium Ltd", "Wealth Management & Platforms"),
]


class McpClient:
    def __init__(self):
        self.p = subprocess.Popen([LOCAL_MCP], stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, text=True, bufsize=1)
        self.n = 0
        self.rpc("initialize", {"protocolVersion": "2024-11-05", "capabilities": {}, "clientInfo": {"name": "telegraph-cascade", "version": "1.0"}}, 60)
        self.p.stdin.write(json.dumps({"jsonrpc": "2.0", "method": "notifications/initialized"}) + "\n")
        self.p.stdin.flush()

    def rpc(self, method, params, timeout=120):
        self.n += 1
        mid = self.n
        self.p.stdin.write(json.dumps({"jsonrpc": "2.0", "id": mid, "method": method, "params": params}) + "\n")
        self.p.stdin.flush()
        end = time.time() + timeout
        while time.time() < end:
            r, _, _ = select.select([self.p.stdout], [], [], 2)
            if not r:
                continue
            line = self.p.stdout.readline()
            if not line:
                raise RuntimeError("MCP stdio closed")
            try:
                msg = json.loads(line)
            except ValueError:
                continue
            if msg.get("id") == mid:
                return msg
        raise TimeoutError(f"{method} timed out")

    def close(self):
        try:
            self.p.stdin.close()
            self.p.terminate()
        except Exception:
            pass


def fetch_asx_quotes():
    quotes = []
    for sym, name, sector in ASX_TICKERS:
        try:
            url = f"https://asx.api.markitdigital.com/asx-research/1.0/companies/{sym}/header"
            req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
            d = json.loads(urllib.request.urlopen(req, timeout=15).read()).get("data") or {}
            quotes.append({
                "ticker": f"{sym}.AX",
                "code": sym,
                "name": d.get("displayName") or name,
                "sector": sector,
                "price_aud": d.get("priceLast"),
                "change_aud": d.get("priceChange"),
                "change_pct": round(float(d.get("priceChangePercent") or 0), 3),
                "volume": d.get("volume"),
                "market_cap_aud": d.get("marketCap"),
                "source_url": url,
                "fetched_at": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
            })
        except Exception as e:
            quotes.append({"ticker": f"{sym}.AX", "code": sym, "name": name, "sector": sector, "error": str(e)[:120]})
    return quotes


def main():
    OUT.parent.mkdir(parents=True, exist_ok=True)
    print("Fetching live ASX equity quotes from ASX Markit API...", flush=True)
    asx = fetch_asx_quotes()
    print(f"Fetched {len([q for q in asx if q.get('price_aud')])}/{len(asx)} live ASX quotes!", flush=True)

    existing_by_key = {}
    if OUT.is_file():
        try:
            prev = json.loads(OUT.read_text())
            for r in prev.get("mcp_investigations") or []:
                if r.get("receipt_hash"):
                    existing_by_key[(r.get("incident_id"), r.get("hop"), r.get("miner"))] = r
        except Exception:
            pass

    receipts = []
    if os.path.isfile(LOCAL_MCP):
        client = McpClient()
        try:
            for item in INVESTIGATIONS:
                key = (item["incident_id"], item["hop"], item["miner"])
                t0 = time.time()
                try:
                    msg = client.rpc("tools/call", {
                        "name": "telegraph_ask_miner",
                        "arguments": {
                            "miner": item["miner"],
                            "intent": item["intent"],
                            "question": item["question"],
                            "payment": "escrow",
                        },
                    }, timeout=95)
                    elapsed = round(time.time() - t0, 2)
                    res = msg.get("result", {})
                    txt = "".join(c.get("text", "") for c in res.get("content", []) if isinstance(c, dict))
                    parsed = json.loads(txt)
                    rc = parsed.get("receipt") or {}
                    if not rc.get("receipt_hash"):
                        raise ValueError(f"missing receipt_hash: {txt[:160]}")
                    rec = {
                        **item,
                        "executed_at": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
                        "elapsed_sec": elapsed,
                        "cost_usd": float(parsed.get("cost_usd") or 0.01),
                        "receipt_hash": rc.get("receipt_hash"),
                        "epoch_id": rc.get("epoch_id"),
                        "signal_hash": rc.get("signal_hash"),
                        "answer": parsed.get("answer"),
                    }
                    receipts.append(rec)
                    print(f"MCP OK [{item['incident_id']} hop {item['hop']}] {item['miner']} -> {elapsed}s receipt={str(rc.get('receipt_hash'))[:18]}...", flush=True)
                except Exception as e:
                    print(f"MCP WARN [{item['incident_id']}] {item['miner']}: {e}", flush=True)
                    if key in existing_by_key:
                        receipts.append(existing_by_key[key])
                        print(f"MCP KEEP [{item['incident_id']} hop {item['hop']}] {item['miner']} prior receipt={str(existing_by_key[key].get('receipt_hash'))[:18]}...", flush=True)
                time.sleep(2)
        finally:
            client.close()

    # Also read current Telegraph node epoch & canonical WASM evaluator count
    ep = json.loads(urllib.request.urlopen(urllib.request.Request("https://devnode.telegraphprotocol.com/api/epoch", headers={"User-Agent": "curl/8.5.0"}), timeout=20).read())
    payload = {
        "generated_at": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "node": "https://devnode.telegraphprotocol.com",
        "epoch": ep.get("current_epoch"),
        "mcp_package": "@telegraphprotocol/telegraph-protocol-mcp@2.4.0",
        "total_escrow_calls": len(receipts),
        "total_cost_usd": round(sum(r.get("cost_usd", 0) for r in receipts), 2),
        "asx_quotes": asx,
        "mcp_investigations": receipts,
    }
    OUT.write_text(json.dumps(payload, indent=2) + "\n")
    print(f"Saved {len(receipts)} live MCP escrow receipts + {len(asx)} ASX quotes to {OUT}", flush=True)


if __name__ == "__main__":
    main()
