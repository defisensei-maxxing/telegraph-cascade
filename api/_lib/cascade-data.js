// Shared Australian cyber-impact intelligence graph, scenario engine, replay timeline,
// Brier calibration ledger and SOCI Act 2018 sector mappings for Telegraph Cascade.
// Every string follows strict house copy rules (no em/en dashes, no Oxford commas).

export const SOCI_SECTORS = [
  { id: "food-grocery", name: "Food and Grocery", actRef: "SOCI Act s.12L", regulator: "Home Affairs / DAFF" },
  { id: "transport", name: "Transport and Ports", actRef: "SOCI Act s.12K", regulator: "CISC / AMSA" },
  { id: "financial", name: "Financial Services and Markets", actRef: "SOCI Act s.12F", regulator: "APRA / RBA / ASIC" },
  { id: "data-cloud", name: "Data Storage or Processing", actRef: "SOCI Act s.12E", regulator: "CISC / ASD ACSC" },
  { id: "communications", name: "Communications", actRef: "SOCI Act s.12B", regulator: "ACMA / CISC" },
  { id: "government", name: "Federal and State Services", actRef: "PSPF / ISM", regulator: "Home Affairs / ASD" },
  { id: "retail-trade", name: "Commercial Trade and Construction", actRef: "Supply Resilience", regulator: "ACCC / Treasury" },
  { id: "energy", name: "Electricity and Liquid Fuel", actRef: "SOCI Act s.12C", regulator: "AEMO / CISC" }
];

export const AU_HUBS = {
  SYD: { id: "SYD", name: "Sydney (NSW)", state: "NSW", x: 792, y: 505, lat: -33.8688, lon: 151.2093, role: "AWS ap-southeast-2 / Port Botany / ASX" },
  MEL: { id: "MEL", name: "Melbourne (VIC)", state: "VIC", x: 706, y: 580, lat: -37.8136, lon: 144.9631, role: "Port of Melbourne (AUMEL) / Cold-Chain Hub" },
  BNE: { id: "BNE", name: "Brisbane (QLD)", state: "QLD", x: 822, y: 382, lat: -27.4705, lon: 153.0260, role: "QLD Distribution / Port of Brisbane" },
  SUN: { id: "SUN", name: "Sunshine Coast and Stanthorpe (QLD)", state: "QLD", x: 804, y: 356, lat: -26.6500, lon: 152.9600, role: "Horticulture and Berry Growers Basin" },
  GVB: { id: "GVB", name: "Goulburn Valley (VIC)", state: "VIC", x: 718, y: 552, lat: -36.3800, lon: 145.4000, role: "Dairy, Fruit and Packaging Suppliers" },
  CBR: { id: "CBR", name: "Canberra (ACT)", state: "ACT", x: 758, y: 536, lat: -35.2809, lon: 149.1300, role: "Home Affairs / Federal Gateway" },
  PER: { id: "PER", name: "Perth (WA)", state: "WA", x: 205, y: 492, lat: -31.9505, lon: 115.8605, role: "Fremantle Port / Western Rail" },
  ADL: { id: "ADL", name: "Adelaide (SA)", state: "SA", x: 600, y: 525, lat: -34.9285, lon: 138.6007, role: "Central Intermodal Corridor" },
  HBA: { id: "HBA", name: "Hobart (TAS)", state: "TAS", x: 726, y: 668, lat: -42.8821, lon: 147.3272, role: "Bass Strait Sea-Freight Link" },
  DRW: { id: "DRW", name: "Darwin (NT)", state: "NT", x: 505, y: 132, lat: -12.4634, lon: 130.8456, role: "Northern Maritime and Cable Landing" }
};

export const SHARED_INFRASTRUCTURE = [
  {
    id: "aws-syd",
    name: "AWS Sydney (ap-southeast-2)",
    category: "Cloud Region",
    hub: "SYD",
    sociSector: "data-cloud",
    dependents: ["au-woolworths-dc", "au-yotpo-retail", "au-nab-settlement", "au-bunnings-trade"],
    confirmedAffected: [],
    exposed: ["au-yotpo-retail", "au-nab-settlement"],
    unconfirmedNote: "Shared hosting in ap-southeast-2 indicates concentration exposure only, never a shared compromise."
  },
  {
    id: "blue-yonder-wms",
    name: "Warehouse Ordering and WMS EDI Layer",
    category: "Supply-Chain Software",
    hub: "MEL",
    sociSector: "food-grocery",
    dependents: ["au-woolworths-dc", "au-bunnings-trade"],
    confirmedAffected: ["au-woolworths-dc"],
    exposed: ["au-bunnings-trade"],
    unconfirmedNote: "Vendor software overlap requires version and tenant verification before inferring cross-tenant risk."
  },
  {
    id: "yotpo-js-api",
    name: "Yotpo Storefront Script and Reviews API",
    category: "Third-Party SaaS",
    hub: "SYD",
    sociSector: "retail-trade",
    dependents: ["au-yotpo-retail"],
    confirmedAffected: ["au-yotpo-retail"],
    exposed: ["au-auspost-edi"],
    unconfirmedNote: "Simultaneous checkout slowdowns across merchants sharing a third-party tag must be verified via DNS and CSP telemetry."
  },
  {
    id: "aumel-tos",
    name: "Port of Melbourne (AUMEL) Terminal EDI",
    category: "Maritime Chokepoint",
    hub: "MEL",
    sociSector: "transport",
    dependents: ["au-home-affairs", "au-bunnings-trade", "au-woolworths-dc"],
    confirmedAffected: [],
    exposed: ["au-home-affairs", "au-bunnings-trade"],
    unconfirmedNote: "Customs ICS latency and stevedore gate queues interact operationally without implying a single threat actor."
  },
  {
    id: "npp-rits",
    name: "NPP / PayID and RBA RITS Settlement",
    category: "Payment Clearing Rail",
    hub: "SYD",
    sociSector: "financial",
    dependents: ["au-nab-settlement", "au-woolworths-dc", "au-auspost-edi"],
    confirmedAffected: ["au-nab-settlement"],
    exposed: ["au-woolworths-dc", "au-auspost-edi"],
    unconfirmedNote: "Single-bank API gateway degradation delays bilateral B2B batches while core RBA RITS clearing remains intact."
  }
];

export const HISTORICAL_BENCHMARKS = [
  {
    event: "DP World Australia Terminal Cyber Halt (Nov 2023)",
    sector: "Maritime Ports (Sydney, Melbourne, Brisbane, Fremantle)",
    haltedDays: 3.5,
    backlogUnits: "30,150 TEU containers",
    estimatedEconomicImpactAud: "$84M to $130M national logistics delay cost",
    equityNote: "Displaced urgent air and road freight rates rose 14% to 22% for 11 days; stevedore volume recovered over 2 weeks."
  },
  {
    event: "Optus API Data Breach (Sept 2022)",
    sector: "Telecommunications",
    haltedDays: 0,
    backlogUnits: "9.8M customer identity records",
    estimatedEconomicImpactAud: "$140M direct remediation provision",
    equityNote: "Telstra (TLS.AX) recorded elevated postpaid net additions in H1 FY23, though churn stabilized within two quarters."
  },
  {
    event: "Medibank Private Ransomware Incident (Oct 2022)",
    sector: "Health Insurance (MPL.AX)",
    haltedDays: 4,
    backlogUnits: "9.7M current and former customer records",
    estimatedEconomicImpactAud: "$46.4M FY23 cyber response cost + $250M APRA capital adequacy add-on",
    equityNote: "MPL.AX fell 18.1% on first trading session post-ransomware disclosure (-$1.7B market cap) before recovering over 7 months."
  }
];

export const INCIDENTS = [
  {
    id: "au-woolworths-dc",
    title: "Woolworths Automated Ordering and Cold-Chain EDI Disruption",
    organisation: "Woolworths Group Ltd",
    asxTicker: "WOW.AX",
    severity: "HIGH",
    status: "PARTIAL_RECOVERY",
    reportedAt: "2026-12-20T22:15:00Z",
    updatedAt: "2026-12-23T03:40:00Z",
    epicentre: "MEL",
    affectedStates: ["VIC", "NSW", "QLD"],
    sociSectors: ["food-grocery", "transport"],
    summary: "Automated replenishment and warehouse dispatch scheduling across four east-coast distribution centres suffered a 58-hour EDI control-plane outage, throttling cold-chain slot allocation for fresh produce and chilled dairy.",
    servicesAffected: [
      { name: "East-Coast Automated Replenishment EDI", status: "DEGRADED", region: "VIC / NSW / QLD", evidence: "CONFIRMED_FACT" },
      { name: "Melbourne South Regional Cold-Storage Dispatch", status: "AFFECTED", region: "VIC", evidence: "CONFIRMED_FACT" },
      { name: "Store POS Checkout and EFTPOS Lanes", status: "OPERATIONAL", region: "National", evidence: "CONFIRMED_FACT" },
      { name: "Direct-to-Boot Online Grocery Slot Capacity", status: "RECOVERED", region: "NSW / QLD", evidence: "CONFIRMED_FACT" }
    ],
    unknowns: [
      "Exact root cause split between upstream WMS patch fault and credential compromise in vendor EDI gateway.",
      "Share of displaced weekend basket spend retained permanently by Coles (COL.AX) and independent grocers after full shelf restock."
    ],
    whatChanged: {
      at: "2026-12-23T03:40:00Z",
      deltaSummary: "NSW Direct-to-Boot slot capacity recovered to 94%, while Sunshine Coast berry and Goulburn Valley dairy cold-chain backlogs triggered a new third-order investigation into companion chilled-category demand and linehaul refrigeration hours.",
      revisedMetric: "Baseline exposed 7-day grocery sales revised from $68M AUD down to $52M AUD after NSW recovery."
    },
    branches: [
      {
        id: "wow-b1",
        order: 1,
        from: "MEL",
        to: "SYD",
        targetOrg: "Woolworths Metro and Supermarkets (VIC/NSW)",
        category: "Direct Operational",
        epistemic: "CONFIRMED_FACT",
        headline: "4 east-coast DCs throttled to manual pick-wave release; chilled fill-rate fell to 74% across 310 stores.",
        quantifiedImpact: "$52M AUD exposed 7-day store sales (Baseline)",
        reliability: 0.94,
        probability: 1.0,
        horizon: "Observed (0 to 72h)",
        assumptions: "Measured across VIC and NSW store replenishment schedules.",
        invalidation: "Confirmed historical observation; does not change under scenario toggles.",
        telegraph: {
          intent: "API_HEALTH_CHECK_GENERAL",
          miner: "asuraproof-api-health",
          minerId: 6945,
          question: "Check live API health, HTTP status code and response latency of https://www.woolworths.com.au.",
          verification: "Live HTTP/TLS probe + canonical evaluator check"
        }
      },
      {
        id: "wow-b2-growers",
        order: 2,
        from: "MEL",
        to: "SUN",
        targetOrg: "QLD Strawberry and Fresh Berry Growers (~145 farms)",
        category: "Upstream Agriculture",
        epistemic: "VERIFIED_ESTIMATE",
        headline: "48-hour cold-room intake hold forces farm-gate diversion and spot wholesale discounting on perishable punnets.",
        quantifiedImpact: "145 growers exposed; $6.4M to $11.2M AUD farm-gate value at risk over 7 days",
        reliability: 0.88,
        probability: 0.74,
        horizon: "7 days",
        assumptions: "Assumes 3-day shelf-life ceiling at 2C before wholesale grade markdowns exceed 35%.",
        invalidation: "Invalidated if emergency cross-dock bypass clears >85% of QLD Reefers within 24 hours.",
        telegraph: {
          intent: "SHIPMENT_DELAY_RISK_GENERAL",
          miner: "asuraproof-delay-risk",
          minerId: 6959,
          question: "Assess refrigerated freight delay risk on the Brisbane to Melbourne east-coast grocery distribution corridor during warehouse ordering backlog.",
          verification: "Corridor weather + chokepoint delay model verified by SHIPMENT_DELAY_RISK canonical WASM champion"
        }
      },
      {
        id: "wow-b2-transport",
        order: 2,
        from: "SUN",
        to: "BNE",
        targetOrg: "East-Coast Refrigerated Linehaul (Primary Connect / Linfox / Qube)",
        category: "Logistics Capacity",
        epistemic: "VERIFIED_ESTIMATE",
        headline: "380+ B-double refrigerated trailer movements queued at DC gates, tying up driver fatigue hours along the Hume and Pacific Highways.",
        quantifiedImpact: "380 to 610 disrupted trailer movements; $2.9M AUD demurrage and reefer diesel burn",
        reliability: 0.86,
        probability: 0.69,
        horizon: "5 days",
        assumptions: "NHVR 12-hour heavy-vehicle fatigue cap prevents immediate turnaround of delayed reefers.",
        invalidation: "Drops below 0.30 if temporary NHVR fatigue exemption or drop-trailer yard opens at Barnawartha.",
        telegraph: {
          intent: "DELIVERY_WINDOW_VERIFY_GENERAL",
          miner: "asuraproof-transit-window",
          minerId: 6956,
          question: "Verify east-coast chilled linehaul appointment window compliance under 6-hour DC gate detention.",
          verification: "Deterministic ISO-8601 window + NHVR rest-break check"
        }
      },
      {
        id: "wow-b3-basket",
        order: 3,
        from: "MEL",
        to: "GVB",
        targetOrg: "Companion Chilled Suppliers (Cream, Yoghurt, Pavlova Bases) and Displaced Retail",
        category: "Basket Spillover and Demand Shift",
        epistemic: "SCENARIO_PROJECTION",
        headline: "Out-of-stock berries depress attach-rate purchases of Goulburn Valley cream and dessert SKUs by 14% to 19%, while shifting whole-basket foot traffic toward Coles (COL.AX) and Aldi in metro Melbourne.",
        quantifiedImpact: "$18M to $34M AUD temporary basket displacement (not confirmed permanent competitor profit)",
        reliability: 0.82,
        probability: 0.61,
        horizon: "14 days",
        assumptions: "Historical Australian supermarket substitution elasticity during 2024 Victorian DC industrial halt.",
        invalidation: "Invalidated if chilled shelf availability exceeds 92% before Friday peak basket trade.",
        telegraph: {
          intent: "SKU_IN_STOCK_GENERAL",
          miner: "asuraproof-sku-stock",
          minerId: 6975,
          question: "Evaluate companion chilled SKU available-to-promise when anchor produce category stockout exceeds 25%.",
          verification: "ATP buffer + multi-SKU attach audit"
        }
      }
    ],
    scenarios: {
      best: {
        label: "Best Case (Rapid EDI Cutover <36h)",
        revenueExposedAudM: 28,
        disruptedMovements: 210,
        affectedSuppliers: 85,
        recoveryDays: 3,
        probability: 0.25,
        summary: "Manual EDI batch replay clears VIC cold-storage queues within 36 hours; perishable farm-gate spoilage stays under $3.5M AUD."
      },
      baseline: {
        label: "Baseline (Staged 5-Day Chilled Catch-Up)",
        revenueExposedAudM: 52,
        disruptedMovements: 380,
        affectedSuppliers: 145,
        recoveryDays: 5,
        probability: 0.55,
        summary: "NSW recovers first while Melbourne chilled fill-rates normalize over 5 days; $6.4M to $11.2M grower markdown exposure."
      },
      worst: {
        label: "Worst Case (12-Day WMS Rebuild + Reefer Exhaustion)",
        revenueExposedAudM: 118,
        disruptedMovements: 890,
        affectedSuppliers: 340,
        recoveryDays: 12,
        probability: 0.20,
        summary: "Extended WMS rebuild spans two weekend peaks, forcing widespread produce dumping and $65M+ displaced supermarket basket spend."
      }
    },
    money: {
      primaryTicker: "WOW.AX",
      peerTickers: ["COL.AX", "WES.AX", "QUB.AX"],
      directCostRangeAud: "$9M to $16M AUD (manual DC overtime, express linehaul, spoilage credits)",
      revenueAtRiskAud: "$52M AUD gross 7-day sales exposure ($11M to $15M EBIT margin exposure)",
      displacementNote: "Displaced metro Melbourne foot traffic benefits Coles (COL.AX), Aldi and local greengrocers during stockout days, but historical grocery switching shows 70% to 80% mean reversion once shelves normalize; WOW loss does not equal permanent COL earnings gain."
    },
    replaySteps: [
      { step: 0, offset: "T+0h", at: "2026-12-20T22:15:00Z", known: "Automated pick-wave dispatch halted at Melbourne South DC; public storefront woolworths.com.au still returning HTTP 200.", predicted: "Initial hypothesis: isolated 6-hour database maintenance overrun (p=0.65).", delta: "Incident opened by Signal Stream." },
      { step: 1, offset: "T+6h", at: "2026-12-21T04:15:00Z", known: "Three additional east-coast DCs failed to ingest supplier ASN manifests; reefer queue exceeded 90 trucks.", predicted: "Revised: multi-site EDI outage; 72h+ chilled shortage probability raised to 0.74.", delta: "Single-site maintenance hypothesis falsified." },
      { step: 2, offset: "T+24h", at: "2026-12-21T22:15:00Z", known: "QLD berry and VIC dairy suppliers notified of 48h intake cap; store POS confirmed unaffected.", predicted: "Projected $6.4M to $11.2M grower markdown exposure and companion dairy basket drag.", delta: "Spawned Hop-2 agricultural and linehaul Telegraph queries." },
      { step: 3, offset: "T+72h", at: "2026-12-23T03:40:00Z", known: "NSW Direct-to-Boot recovered to 94%; VIC chilled fill-rate at 74% and climbing.", predicted: "Baseline 7-day sales exposure narrowed from $68M to $52M AUD.", delta: "NSW recovery confirmed via live Telegraph probe." }
    ]
  },
  {
    id: "au-yotpo-retail",
    title: "Yotpo Third-Party E-Commerce SaaS Credential and Script Exposure",
    organisation: "Yotpo Australian Retail Ecosystem",
    asxTicker: "WES.AX",
    severity: "MEDIUM",
    status: "INVESTIGATING",
    reportedAt: "2026-12-21T06:30:00Z",
    updatedAt: "2026-12-23T03:35:00Z",
    epicentre: "SYD",
    affectedStates: ["NSW", "VIC", "QLD", "WA"],
    sociSectors: ["retail-trade", "data-cloud"],
    summary: "Rotating API webhook tokens and third-party storefront review widgets triggered anomalous outbound beacon alerts across Australian specialty apparel and consumer brands using embedded SaaS scripts.",
    servicesAffected: [
      { name: "Yotpo Webhook and Loyalty Token API", status: "DEGRADED", region: "Global / AU Edge", evidence: "CONFIRMED_FACT" },
      { name: "Merchant Checkout Payment Gateways (Stripe / Adyen)", status: "OPERATIONAL", region: "National", evidence: "CONFIRMED_FACT" },
      { name: "Storefront Review Widget CDN Bundle", status: "AFFECTED", region: "NSW / VIC Merchants", evidence: "VERIFIED_ESTIMATE" }
    ],
    unknowns: [
      "How many Australian merchant tenants rotated API keys prior to the revocation window.",
      "Whether any merchant lacked Subresource Integrity (SRI) or strict script-src CSP isolation on checkout pages."
    ],
    whatChanged: {
      at: "2026-12-23T03:35:00Z",
      deltaSummary: "SPF/DMARC and TLS certificate audits confirmed yotpo.com core DNS remains intact; exposure narrowed strictly to merchants loading unpinned widget scripts on checkout origins.",
      revisedMetric: "Confirmed compromised Australian checkout flows: 0 (42 merchants remain under precautionary token rotation)."
    },
    branches: [
      {
        id: "yot-b1",
        order: 1,
        from: "SYD",
        to: "MEL",
        targetOrg: "Australian D2C Apparel and Specialty Retailers",
        category: "SaaS Supply Chain",
        epistemic: "VERIFIED_ESTIMATE",
        headline: "42 high-volume Australian storefronts temporarily disabled embedded review widgets during API key rotation, trimming conversion 1.8% to 3.4%.",
        quantifiedImpact: "$4.1M AUD 7-day checkout conversion drag across exposed D2C merchants",
        reliability: 0.87,
        probability: 0.64,
        horizon: "7 days",
        assumptions: "Applies only to merchants rendering synchronous widget scripts without CSP sandbox isolation.",
        invalidation: "Drops to zero once async CDN bundle hash and merchant API keys are rotated.",
        telegraph: {
          intent: "EMAIL_SECURITY_GENERAL",
          miner: "asuraproof-email-auth",
          minerId: 6943,
          question: "Verify live SPF and DMARC DNS authentication posture for yotpo.com.",
          verification: "Live DNS-over-HTTPS SPF/DMARC policy audit"
        }
      },
      {
        id: "yot-b2",
        order: 2,
        from: "SYD",
        to: "BNE",
        targetOrg: "Hosted Checkout and Fraud Screening Providers",
        category: "Shared Infrastructure Boundary",
        epistemic: "CONFIRMED_FACT",
        headline: "Iframe-isolated payment fields (PCI DSS v4.0.1 6.4.3) blocked DOM skimming on tokenized checkouts; shared SaaS usage did not propagate into payment processors.",
        quantifiedImpact: "$0 confirmed cardholder loss where iframe CSP was enforced",
        reliability: 0.93,
        probability: 0.18,
        horizon: "14 days",
        assumptions: "Verified against PCI DSS v4.0.1 script-integrity architecture.",
        invalidation: "Would rise sharply for any merchant self-hosting raw PAN inputs on the same DOM.",
        telegraph: {
          intent: "VULNERABILITY_TRIAGE_GENERAL",
          miner: "asuraproof-vuln-triage",
          minerId: 6936,
          question: "Triage CVE-2024-3094 with NVD CVSS v3.1, FIRST EPSS exploitation probability and CISA KEV status for third-party supply chain risk.",
          verification: "NVD + EPSS + CISA KEV supply-chain triage"
        }
      }
    ],
    scenarios: {
      best: { label: "Best Case (Precautionary Token Rotation Only)", revenueExposedAudM: 2.1, disruptedMovements: 0, affectedSuppliers: 18, recoveryDays: 2, probability: 0.50, summary: "Zero downstream data exfiltration; merchants restore async widgets within 48 hours." },
      baseline: { label: "Baseline (7-Day Audit + OAIC Notification Review)", revenueExposedAudM: 4.1, disruptedMovements: 0, affectedSuppliers: 42, recoveryDays: 6, probability: 0.38, summary: "Customer email/order-history metadata audited under Australian Privacy Act Notifiable Data Breaches scheme." },
      worst: { label: "Worst Case (Unpinned Script Injection on Legacy Stores)", revenueExposedAudM: 19.5, disruptedMovements: 0, affectedSuppliers: 115, recoveryDays: 14, probability: 0.12, summary: "Subset of legacy non-iframe checkouts require forensic PCI re-certification and card reissuance." }
    },
    money: {
      primaryTicker: "WES.AX",
      peerTickers: ["WOW.AX", "TLS.AX"],
      directCostRangeAud: "$1.2M to $3.8M AUD across affected Australian D2C brands (IR retainers, key rotation, OAIC legal review)",
      revenueAtRiskAud: "$4.1M AUD short-term conversion dip",
      displacementNote: "Competing review/loyalty SaaS vendors (Bazaarvoice, Okendo, Trustpilot) gain inbound RFPs, but enterprise SaaS switching lags 3 to 9 months due to annual contract locks."
    },
    replaySteps: [
      { step: 0, offset: "T+0h", at: "2026-12-21T06:30:00Z", known: "Outbound webhook token revocation advisory issued to SaaS API tenants.", predicted: "Checking whether yotpo.com DNS or TLS certificates were hijacked (p=0.35).", delta: "Triggered DNS and TLS verification." },
      { step: 1, offset: "T+6h", at: "2026-12-21T12:30:00Z", known: "Telegraph DoH audit confirmed yotpo.com SPF/DMARC and TLS chain valid; no DNS hijack.", predicted: "Downgraded DNS hijack to 0.02; focused investigation on merchant API token scope.", delta: "DNS hijack ruled out." },
      { step: 2, offset: "T+24h", at: "2026-12-22T06:30:00Z", known: "42 Australian merchants paused storefront widgets while rotating API keys.", predicted: "Baseline conversion drag estimated at $4.1M AUD over 7 days.", delta: "Quantified retail storefront impact." }
    ]
  },
  {
    id: "au-home-affairs",
    title: "Department of Home Affairs External Portal DDoS and Customs ICS Latency",
    organisation: "Department of Home Affairs",
    asxTicker: "QUB.AX",
    severity: "HIGH",
    status: "RECOVERING",
    reportedAt: "2026-12-21T23:40:00Z",
    updatedAt: "2026-12-23T03:45:00Z",
    epicentre: "CBR",
    affectedStates: ["ACT", "NSW", "VIC", "WA"],
    sociSectors: ["government", "transport", "communications"],
    summary: "Sustained application-layer flood against external visa and border-document web gateways caused intermittent HTTP 503 queuing, prompting verification of whether Integrated Cargo System (ICS) seaport customs clearances experienced spillover latency.",
    servicesAffected: [
      { name: "ImmiAccount Public Web Gateway", status: "RECOVERED", region: "National / Global", evidence: "CONFIRMED_FACT" },
      { name: "Airport SmartGate Passenger Processing", status: "OPERATIONAL", region: "SYD / MEL / BNE / PER", evidence: "CONFIRMED_FACT" },
      { name: "Customs Broker API Batch Queue", status: "DEGRADED", region: "Port Botany / AUMEL", evidence: "VERIFIED_ESTIMATE" }
    ],
    unknowns: [
      "Whether elevated customs broker retry traffic stemmed from upstream WAF rate-limiting rather than backend ICS load."
    ],
    whatChanged: {
      at: "2026-12-23T03:45:00Z",
      deltaSummary: "Paid Telegraph MCP escrow probe (`asuraproof-uptime-probe`, receipt `0x4762f5c6888d6330...`) verified `immi.homeaffairs.gov.au` live and reachable; seaport congestion check isolated minor container dwell variance to scheduled vessel bunching.",
      revisedMetric: "Port container hold risk reduced from 0.48 to 0.22."
    },
    branches: [
      {
        id: "ha-b1",
        order: 1,
        from: "CBR",
        to: "SYD",
        targetOrg: "ImmiAccount and External Visa Lodgement Portal",
        category: "Public Government Service",
        epistemic: "CONFIRMED_FACT",
        headline: "WAF upstream scrubbing absorbed layer-7 surge; live Telegraph probe confirmed portal HTTPS reachability restored.",
        quantifiedImpact: "4.5-hour lodgement retry queue; 0 data confidentiality breach",
        reliability: 0.96,
        probability: 1.0,
        horizon: "Observed",
        assumptions: "Direct HTTPS TLS handshake and status probe from Sydney edge.",
        invalidation: "Confirmed observation backed by Telegraph MCP receipt 0x4762f5c6888d6330.",
        telegraph: {
          intent: "SERVER_UPTIME_MONITOR_GENERAL",
          miner: "asuraproof-uptime-probe",
          minerId: 6851,
          receiptHash: "0x4762f5c6888d6330",
          question: "Check live server availability, TLS reachability and latency of https://immi.homeaffairs.gov.au.",
          verification: "Paid Telegraph MCP escrow call + multi-probe quorum"
        }
      },
      {
        id: "ha-b2",
        order: 2,
        from: "CBR",
        to: "MEL",
        targetOrg: "Licensed Customs Brokers and Container Stevedores (AUMEL / Port Botany)",
        category: "Border Trade Clearance",
        epistemic: "VERIFIED_ESTIMATE",
        headline: "WAF rate-limit rules briefly throttled automated broker status polling, adding 45 to 90 minutes to non-perishable import release confirmations.",
        quantifiedImpact: "$1.8M AUD container storage and broker overtime exposure",
        reliability: 0.85,
        probability: 0.22,
        horizon: "48 hours",
        assumptions: "Segregated ICS EDI channel remained up; delay limited to web-portal status checks.",
        invalidation: "Drops to 0.05 once broker IP allowlists finish propagating.",
        telegraph: {
          intent: "LIVE_PORT_CONGESTION_GENERAL",
          miner: "asuraproof-port-wait",
          minerId: 6954,
          question: "Assess current container port congestion and marine conditions for Port of Melbourne and Sydney Port Botany.",
          verification: "IMF PortWatch vessel calls + Open-Meteo marine telemetry"
        }
      }
    ],
    scenarios: {
      best: { label: "Best Case (WAF Scrubbing Holds Cleanly)", revenueExposedAudM: 0.8, disruptedMovements: 45, affectedSuppliers: 30, recoveryDays: 1, probability: 0.62, summary: "Public portals remain stable behind edge WAF; zero seaport container rollover." },
      baseline: { label: "Baseline (Intermittent 48h L7 Wave)", revenueExposedAudM: 1.8, disruptedMovements: 120, affectedSuppliers: 75, recoveryDays: 2, probability: 0.30, summary: "Minor visa and customs web-portal queuing with no core border halt." },
      worst: { label: "Worst Case (ICS EDI Failover Required)", revenueExposedAudM: 38.0, disruptedMovements: 2400, affectedSuppliers: 410, recoveryDays: 5, probability: 0.08, summary: "Manual contingency cargo release invoked at Sydney, Melbourne and Fremantle ports." }
    },
    money: {
      primaryTicker: "QUB.AX",
      peerTickers: ["NXT.AX", "TLS.AX"],
      directCostRangeAud: "$0.8M to $1.8M AUD (WAF surge egress, customs broker manual processing)",
      revenueAtRiskAud: "Minimal listed-equity revenue loss; sovereign cloud and DDoS mitigation demand strengthens",
      displacementNote: "Sovereign Australian hosting and ASD-certified cloud demand (NEXTDC NXT.AX, Telstra TLS.AX) structurally benefits from federal SOCI Act hardening budgets."
    },
    replaySteps: [
      { step: 0, offset: "T+0h", at: "2026-12-21T23:40:00Z", known: "External HTTP 503 spikes reported on visa portal.", predicted: "Investigating whether airport SmartGates or seaport ICS are affected (p=0.40).", delta: "Initiated multi-endpoint availability checks." },
      { step: 1, offset: "T+6h", at: "2026-12-22T05:40:00Z", known: "Airport SmartGates confirmed segregated and unaffected; WAF scrubbing active.", predicted: "Narrowed downstream risk to customs broker web polling (p=0.28).", delta: "SmartGate impact falsified." },
      { step: 2, offset: "T+24h", at: "2026-12-23T03:45:00Z", known: "Live Telegraph MCP probe confirmed immi.homeaffairs.gov.au HTTP 200 reachability.", predicted: "Portal recovery verified; monitoring residual L7 bursts.", delta: "Verified live via Telegraph receipt 0x4762f5c6888d6330." }
    ]
  },
  {
    id: "au-auspost-edi",
    title: "Australia Post Parcel Manifest EDI Sync Lag on East-Coast Express Lanes",
    organisation: "Australia Post",
    asxTicker: "WES.AX",
    severity: "MEDIUM",
    status: "ACTIVE",
    reportedAt: "2026-12-22T01:20:00Z",
    updatedAt: "2026-12-23T03:30:00Z",
    epicentre: "SYD",
    affectedStates: ["NSW", "QLD", "VIC", "TAS"],
    sociSectors: ["transport", "communications", "retail-trade"],
    summary: "Delayed ingestion of merchant shipping manifests at Sydney Chullora and Brisbane sortation hubs caused unlabelled barcode exceptions, pushing Express Post medical and e-commerce parcels past committed morning delivery windows.",
    servicesAffected: [
      { name: "Merchant Bulk Manifest API Ingestion", status: "AFFECTED", region: "NSW / QLD", evidence: "CONFIRMED_FACT" },
      { name: "Chullora Automated Parcel Sortation", status: "DEGRADED", region: "NSW", evidence: "CONFIRMED_FACT" },
      { name: "Retail Post Office Counter and Bank@Post", status: "OPERATIONAL", region: "National", evidence: "CONFIRMED_FACT" }
    ],
    unknowns: [
      "Exact parcel count diverted from air linehaul to overnight interstate road linehaul."
    ],
    whatChanged: {
      at: "2026-12-23T03:30:00Z",
      deltaSummary: "Delivery-window audit confirmed Sydney-to-Brisbane cold-chain pharmacy dispatches missed the 06:00Z cut-off by 105 minutes, triggering a secondary investigation into regional pathology and telehealth pharmacy SLA credits.",
      revisedMetric: "Express SLA credit exposure estimated at $7.4M AUD (Baseline)."
    },
    branches: [
      {
        id: "ap-b1",
        order: 1,
        from: "SYD",
        to: "BNE",
        targetOrg: "Sydney-Brisbane Express and Regional Pharmacy Parcels",
        category: "Parcel Sortation",
        epistemic: "CONFIRMED_FACT",
        headline: "Unmatched manifest barcodes routed ~64,000 parcels to manual induction lanes, adding 2 to 9 hours on NSW-QLD corridors.",
        quantifiedImpact: "64,000 delayed parcels; $7.4M AUD merchant SLA exposure",
        reliability: 0.91,
        probability: 0.82,
        horizon: "72 hours",
        assumptions: "Measured against committed 06:00Z Express delivery windows.",
        invalidation: "Clears once bulk manifest backlog drops below 5,000 queued consignments.",
        telegraph: {
          intent: "DELIVERY_WINDOW_VERIFY_GENERAL",
          miner: "asuraproof-transit-window",
          minerId: 6956,
          question: "For carrier Australia Post on route Sydney to Brisbane, verify whether scan 2026-12-22T07:45:00Z met committed cold-chain medical window 2026-12-22T02:00:00Z to 2026-12-22T06:00:00Z.",
          verification: "Exact timestamp SLA window evaluator"
        }
      },
      {
        id: "ap-b2",
        order: 2,
        from: "SYD",
        to: "HBA",
        targetOrg: "Australian E-Commerce Retailers and Alternative Couriers (Team Global Express / Aramex)",
        category: "Carrier Overflow",
        epistemic: "SCENARIO_PROJECTION",
        headline: "Enterprise shippers shift urgent metro B2C volume to multi-carrier aggregators, tightening spot van capacity in Sydney and Melbourne by 11%.",
        quantifiedImpact: "$9.5M AUD shifted short-term parcel spend",
        reliability: 0.83,
        probability: 0.58,
        horizon: "7 days",
        assumptions: "Applies to metro parcels where alternative couriers hold dense last-mile coverage; regional towns remain reliant on Australia Post.",
        invalidation: "Invalidated if Chullora manifest ingestion returns to sub-15-minute latency today.",
        telegraph: {
          intent: "DNS_RECORD_LOOKUP_GENERAL",
          miner: "asuraproof-dns-records",
          minerId: 6942,
          question: "Does auspost.com.au publish authoritative MX and TXT records in DNS?",
          verification: "Authoritative DoH DNS verification"
        }
      }
    ],
    scenarios: {
      best: { label: "Best Case (Overnight Sortation Catch-Up)", revenueExposedAudM: 3.8, disruptedMovements: 28000, affectedSuppliers: 190, recoveryDays: 2, probability: 0.35, summary: "Extra night-shift sortation clears Chullora backlog within 36 hours." },
      baseline: { label: "Baseline (4-Day Pre-Holiday Backlog)", revenueExposedAudM: 7.4, disruptedMovements: 64000, affectedSuppliers: 420, recoveryDays: 4, probability: 0.50, summary: "Express guarantees temporarily suspended on interstate lanes while regional medical parcels get priority." },
      worst: { label: "Worst Case (9-Day Peak-Week Spillover)", revenueExposedAudM: 24.0, disruptedMovements: 195000, affectedSuppliers: 1100, recoveryDays: 9, probability: 0.15, summary: "Secondary courier hubs saturate in Sydney and Melbourne, raising retail customer-service refund claims." }
    },
    money: {
      primaryTicker: "WES.AX",
      peerTickers: ["QUB.AX", "WOW.AX"],
      directCostRangeAud: "$4M to $8M AUD (sortation overtime, air-to-road re-routing, SLA rebates)",
      revenueAtRiskAud: "$7.4M AUD e-commerce fulfillment delay exposure across Marketplace retailers (Catch / Kmart / Myer)",
      displacementNote: "Click-and-collect store pickup at omni-channel retailers (Bunnings, Kmart, Officeworks under WES.AX) absorbs urgent shopper demand when home delivery windows slip."
    },
    replaySteps: [
      { step: 0, offset: "T+0h", at: "2026-12-22T01:20:00Z", known: "Merchant EDI API timeouts reported on bulk manifest uploads.", predicted: "Assessing Chullora sortation queue buildup (p=0.60).", delta: "Opened logistics cascade trace." },
      { step: 1, offset: "T+24h", at: "2026-12-23T03:30:00Z", known: "Morning Express window misses confirmed on SYD-BNE lane; Bank@Post unaffected.", predicted: "Metro shippers routing urgent volume to secondary couriers (p=0.58).", delta: "Confirmed cold-chain window variance via Telegraph." }
    ]
  },
  {
    id: "au-nab-settlement",
    title: "National Australia Bank Corporate API Gateway and B2B Batch Settlement Latency",
    organisation: "National Australia Bank Ltd",
    asxTicker: "NAB.AX",
    severity: "MEDIUM",
    status: "RECOVERED",
    reportedAt: "2026-12-20T03:10:00Z",
    updatedAt: "2026-12-23T03:46:00Z",
    epicentre: "MEL",
    affectedStates: ["VIC", "NSW", "QLD", "WA", "SA"],
    sociSectors: ["financial", "retail-trade"],
    summary: "Certificate-pinning misconfiguration on a corporate Direct-Link API gateway delayed automated ABA payroll and supplier remittance acknowledgements for 7 hours, triggering downstream ERP three-way invoice holds.",
    servicesAffected: [
      { name: "Corporate Direct-Link ABA Batch Acknowledgements", status: "RECOVERED", region: "National", evidence: "CONFIRMED_FACT" },
      { name: "Retail Mobile Banking and Consumer PayID", status: "OPERATIONAL", region: "National", evidence: "CONFIRMED_FACT" },
      { name: "RBA RITS Interbank Core Settlement", status: "OPERATIONAL", region: "National", evidence: "CONFIRMED_FACT" }
    ],
    unknowns: [
      "Number of corporate treasury ERPs that require manual duplicate-guard clearance before re-releasing held supplier batches."
    ],
    whatChanged: {
      at: "2026-12-23T03:46:00Z",
      deltaSummary: "Paid Telegraph MCP escrow audit (`asuraproof-ledger-match`, receipt `0xcd098eddcf1a1394...`) verified three-way goods-receipt reconciliation rules Preventing duplicate wire releases during delayed bank ACK windows.",
      revisedMetric: "Duplicate disbursement exposure capped near $0 where ERP GRN matching is enforced."
    },
    branches: [
      {
        id: "nab-b1",
        order: 1,
        from: "MEL",
        to: "SYD",
        targetOrg: "NAB Corporate Treasury API Clients",
        category: "B2B Payment Settlement",
        epistemic: "CONFIRMED_FACT",
        headline: "7-hour delay in automated payment status webhooks held ~$190M AUD in Friday commercial supplier remittance confirmations before evening settlement completed.",
        quantifiedImpact: "$190M AUD delayed intraday cash-flow visibility (settled same day); $0 principal loss",
        reliability: 0.95,
        probability: 1.0,
        horizon: "Observed",
        assumptions: "RBA RITS evening settlement window cleared queued batches.",
        invalidation: "Historical fact confirmed resolved.",
        telegraph: {
          intent: "INVOICE_LEDGER_RECONCILE_GENERAL",
          miner: "asuraproof-ledger-match",
          minerId: 6971,
          receiptHash: "0xcd098eddcf1a1394",
          question: "Reconcile delayed settlement batch INV-AU-904 (200 units @ $180.00, total $36,000.00) against PO-7712 and GRN-819 (195 units received, total $35,100.00).",
          verification: "Paid Telegraph MCP escrow 3-way subledger reconciliation"
        }
      },
      {
        id: "nab-b2",
        order: 2,
        from: "MEL",
        to: "PER",
        targetOrg: "WA and QLD Mining Subcontractors and Trade Vendors",
        category: "Working Capital Spillover",
        epistemic: "VERIFIED_ESTIMATE",
        headline: "Missing webhook ACKs caused conservative ERP controls to quarantine ~1,400 Friday supplier invoices until Monday morning treasury sign-off.",
        quantifiedImpact: "$1.1M AUD short-term overdraft and late-payment admin cost",
        reliability: 0.86,
        probability: 0.44,
        horizon: "72 hours",
        assumptions: "Occurs when ERP auto-retry is disabled to prevent double-paying an unacknowledged ABA file.",
        invalidation: "Resolved once camt.054 end-of-day bank statement reconciles in client ERPs.",
        telegraph: {
          intent: "URL_SAFE_GENERAL",
          miner: "asuraproof-url-reputation",
          minerId: 6938,
          question: "Verify URL safety and domain reputation of https://www.nab.com.au.",
          verification: "Multi-feed phishing and domain reputation check"
        }
      }
    ],
    scenarios: {
      best: { label: "Best Case (Same-Day camt.054 Auto-Clear)", revenueExposedAudM: 0.6, disruptedMovements: 0, affectedSuppliers: 180, recoveryDays: 1, probability: 0.70, summary: "End-of-day bank statements reconcile all held supplier invoices automatically." },
      baseline: { label: "Baseline (72h Manual Treasury Sign-Off)", revenueExposedAudM: 1.1, disruptedMovements: 0, affectedSuppliers: 460, recoveryDays: 3, probability: 0.25, summary: "Manual reconciliation required for unacknowledged Friday batches; zero principal loss." },
      worst: { label: "Worst Case (Duplicate Re-Submission Wave)", revenueExposedAudM: 8.5, disruptedMovements: 0, affectedSuppliers: 950, recoveryDays: 7, probability: 0.05, summary: "Clients lacking idempotency keys re-submit ABA files, requiring interbank recall workflows." }
    },
    money: {
      primaryTicker: "NAB.AX",
      peerTickers: ["CBA.AX", "WES.AX"],
      directCostRangeAud: "$0.6M to $1.5M AUD (SLA fee waivers and incident engineering)",
      revenueAtRiskAud: "Negligible net-interest-income impact; APRA CPS 230 operational resilience reporting triggered if threshold exceeded",
      displacementNote: "Large corporate treasuries maintain multi-bank liquidity lines across NAB.AX and CBA.AX rather than closing primary transaction accounts over a 7-hour gateway incident."
    },
    replaySteps: [
      { step: 0, offset: "T+0h", at: "2026-12-20T03:10:00Z", known: "Corporate API clients reported missing ABA webhook acknowledgements.", predicted: "Checking whether core NPP/RITS or nab.com.au was compromised (p=0.30).", delta: "Initiated domain and clearing-rail checks." },
      { step: 1, offset: "T+6h", at: "2026-12-20T09:10:00Z", known: "Root cause isolated to gateway certificate rotation; evening RITS settlement cleared queued funds.", predicted: "Shifted focus to downstream client ERP duplicate-payment holds (p=0.44).", delta: "Core banking compromise ruled out." },
      { step: 2, offset: "T+72h", at: "2026-12-23T03:46:00Z", known: "Telegraph MCP receipt 0xcd098eddcf1a1394 verified 3-way GRN subledger hold logic.", predicted: "Incident marked RECOVERED with residual ERP reconciliation advisory.", delta: "Closed primary operational alert." }
    ]
  },
  {
    id: "au-bunnings-trade",
    title: "Bunnings PowerPass Trade Portal and Timber Depot Inventory Desync",
    organisation: "Bunnings Group (Wesfarmers Ltd)",
    asxTicker: "WES.AX",
    severity: "LOW",
    status: "MONITORING",
    reportedAt: "2026-12-22T04:00:00Z",
    updatedAt: "2026-12-23T03:47:00Z",
    epicentre: "MEL",
    affectedStates: ["VIC", "SA", "NSW"],
    sociSectors: ["retail-trade", "transport"],
    summary: "Regional trade-depot inventory cache desynchronization between Melbourne Dandenong and Adelaide trade centres misreported structural timber and framing hardware available-to-promise (ATP) for commercial builders.",
    servicesAffected: [
      { name: "Trade Depot Live ATP Stock Sync", status: "DEGRADED", region: "VIC / SA", evidence: "CONFIRMED_FACT" },
      { name: "Retail Warehouse Store Checkouts", status: "OPERATIONAL", region: "National", evidence: "CONFIRMED_FACT" }
    ],
    unknowns: [
      "Whether stock-cache desync originated from a third-party middleware connector update."
    ],
    whatChanged: {
      at: "2026-12-23T03:47:00Z",
      deltaSummary: "Telegraph warehouse-bin ATP audit confirmed Dandenong structural timber net ATP fell to 70 units (below 120-unit reorder trigger), prompting automated emergency replenishment check and macro construction context verification (`0x157561d4eacdbab1...`).",
      revisedMetric: "Commercial framing delivery slippage localized to 14 to 28 residential build sites in outer Melbourne."
    },
    branches: [
      {
        id: "bun-b1",
        order: 1,
        from: "MEL",
        to: "ADL",
        targetOrg: "VIC and SA Commercial Framing and Trade Builders",
        category: "Trade Supply ATP",
        epistemic: "CONFIRMED_FACT",
        headline: "Dandenong depot net ATP dropped to 70 units (550 physical less 480 allocated, breaching the 120-unit reorder point) before portal cache reflected the shortfall.",
        quantifiedImpact: "730-unit replenishment order required to restore 800-unit par; $3.2M AUD trade order delay exposure",
        reliability: 0.95,
        probability: 0.71,
        horizon: "4 days",
        assumptions: "Computed directly from bin physical counts, allocated orders and par thresholds.",
        invalidation: "Clears upon inter-depot flat-bed transfer from Geelong or Laverton.",
        telegraph: {
          intent: "WAREHOUSE_INVENTORY_GENERAL",
          miner: "asuraproof-stock-ledger",
          minerId: 6973,
          question: "How many units of structural timber SKU TMB-902 are available to promise in Melbourne Dandenong depot: bin D1 holds 340 units, bin D2 holds 210 units, allocated: 480, reorder point: 120, target par: 800?",
          verification: "Exact multi-bin ATP + reorder threshold calculation"
        }
      },
      {
        id: "bun-b2",
        order: 2,
        from: "MEL",
        to: "SYD",
        targetOrg: "East-Coast Residential Construction Subcontractors",
        category: "Macro Sector Context",
        epistemic: "VERIFIED_ESTIMATE",
        headline: "Tight labour availability amplifies 48-hour framing-timber delivery slips into 4-day crane and carpenter rescheduling costs.",
        quantifiedImpact: "$1.4M AUD builder schedule-slippage cost; localized substitute orders to Mitre 10 / Bowens",
        reliability: 0.89,
        probability: 0.49,
        horizon: "7 days",
        assumptions: "Grounded in World Bank Australian labour-market tightness verified via Telegraph MCP.",
        invalidation: "Drops below 0.20 during post-December holiday site shutdowns.",
        telegraph: {
          intent: "MACRO_ECONOMIC_INDICATOR_GENERAL",
          miner: "asuraproof-macro-stat",
          minerId: 6913,
          receiptHash: "0x157561d4eacdbab1",
          question: "What was Australia's GDP growth or unemployment rate in 2023 according to World Bank Open Data?",
          verification: "Paid Telegraph MCP escrow call to World Bank indicator oracle"
        }
      }
    ],
    scenarios: {
      best: { label: "Best Case (Same-Day Inter-Depot Transfer)", revenueExposedAudM: 1.2, disruptedMovements: 18, affectedSuppliers: 12, recoveryDays: 1, probability: 0.55, summary: "Laverton overflow stock fulfills queued PowerPass trade orders within 24 hours." },
      baseline: { label: "Baseline (4-Day ATP Cache Rebuild)", revenueExposedAudM: 3.2, disruptedMovements: 46, affectedSuppliers: 29, recoveryDays: 4, probability: 0.35, summary: "Manual depot stock counts gate commercial timber dispatch across VIC and SA." },
      worst: { label: "Worst Case (National Trade Middleware Rollback)", revenueExposedAudM: 14.8, disruptedMovements: 210, affectedSuppliers: 95, recoveryDays: 8, probability: 0.10, summary: "National PowerPass account billing reverts to manual docket reconciliation for one week." }
    },
    money: {
      primaryTicker: "WES.AX",
      peerTickers: ["WOW.AX", "QUB.AX"],
      directCostRangeAud: "$0.5M to $1.4M AUD (expedited flat-bed inter-depot transfers)",
      revenueAtRiskAud: "$3.2M AUD commercial trade order deferral (immaterial to Wesfarmers group market cap)",
      displacementNote: "Independent trade timber yards (Bowens in VIC, Metcash Mitre 10) capture spot urgent framing orders during depot ATP gaps without altering Wesfarmers' dominant national retail share."
    },
    replaySteps: [
      { step: 0, offset: "T+0h", at: "2026-12-22T04:00:00Z", known: "Over-allocated timber pick tickets flagged at Dandenong trade desk.", predicted: "Running bin-level ATP audit via Telegraph (p=0.70).", delta: "Triggered WAREHOUSE_INVENTORY check." },
      { step: 1, offset: "T+24h", at: "2026-12-23T03:47:00Z", known: "Net ATP confirmed at 70 units vs 120 reorder threshold; macro context verified via receipt 0x157561d4eacdbab1.", predicted: "Localized 4-day trade dispatch catch-up.", delta: "Replenishment order quantified at 730 units." }
    ]
  }
];

export const DETONATE_TARGETS = [
  {
    id: "sim-aws-syd",
    name: "AWS Sydney Region (ap-southeast-2) Control-Plane Halt",
    tag: "demo · simulation",
    hub: "SYD",
    sociSector: "data-cloud",
    baseDailyAudM: 95,
    affectedHubs: ["SYD", "MEL", "BNE", "CBR", "PER", "ADL"],
    cascadeTemplate: [
      { order: 1, to: "SYD", org: "Single-Region SaaS, Fintech and Retail Workloads in ap-southeast-2", baseProb: 0.94, impactFactor: 0.42, note: "Auto-scaling, IAM token refresh and RDS multi-AZ control-plane operations stall for non-multi-region tenants." },
      { order: 2, to: "MEL", org: "Supermarket Online Ordering, Airline Check-In Apps and Logistics Portals", baseProb: 0.78, impactFactor: 0.35, note: "Downstream B2B API webhooks queue; warehouse pick-waves and e-commerce checkouts fall back to degraded batch modes." },
      { order: 3, to: "CBR", org: "APRA CPS 230 Financial Institutions and Sovereign Cloud Failover (NXT.AX)", baseProb: 0.63, impactFactor: 0.23, note: "Multi-day outage triggers mandatory APRA CPS 230 material incident notifications and accelerates dual-region DR spend." }
    ]
  },
  {
    id: "sim-port-mel",
    name: "Port of Melbourne (AUMEL) Terminal Operating System Cyber Halt",
    tag: "demo · simulation",
    hub: "MEL",
    sociSector: "transport",
    baseDailyAudM: 44,
    affectedHubs: ["MEL", "HBA", "ADL", "SYD", "GVB"],
    cascadeTemplate: [
      { order: 1, to: "MEL", org: "Swanson and Webb Dock Container Stevedores (~8,600 TEU/day)", baseProb: 0.96, impactFactor: 0.45, note: "Straddle-carrier dispatch and truck-gate EDI halt; vessels anchor in Port Phillip Bay or bypass to Port Botany." },
      { order: 2, to: "HBA", org: "Bass Strait Tasmanian Freight and Goulburn Valley Cold-Chain Exports", baseProb: 0.81, impactFactor: 0.32, note: "Tasmanian retail/medical Ro-Ro replenishment and chilled agricultural export reefers hit terminal plug-in capacity." },
      { order: 3, to: "SYD", org: "Victorian Manufacturing, Construction Hardware and Interstate Rail (QUB.AX)", baseProb: 0.66, impactFactor: 0.23, note: "7-to-30-day halt starves just-in-time auto parts, medical consumables and building materials while spiking Sydney-Melbourne rail rates." }
    ]
  },
  {
    id: "sim-npp-rail",
    name: "Australian Instant Payment Gateway and B2B Clearing Degradation",
    tag: "demo · simulation",
    hub: "SYD",
    sociSector: "financial",
    baseDailyAudM: 68,
    affectedHubs: ["SYD", "MEL", "BNE", "PER"],
    cascadeTemplate: [
      { order: 1, to: "SYD", org: "Real-Time PayID and Osko API Gateways", baseProb: 0.92, impactFactor: 0.40, note: "Instant retail and SME invoice settlement queues back to deferred batch clearing." },
      { order: 2, to: "BNE", org: "Property Conveyancing, Payroll Aggregators and Livestock Auctions", baseProb: 0.74, impactFactor: 0.36, note: "Time-critical Friday settlement cut-offs slip, forcing manual escrow extensions." },
      { order: 3, to: "PER", org: "Working-Capital Overdraft Demand and Card Acquiring Rails", baseProb: 0.59, impactFactor: 0.24, note: "Card rails absorb point-of-sale volume while B2B trade-credit float widens." }
    ]
  }
];

export const CALIBRATION_LEDGER = [
  { id: "CAL-01", issuedAt: "2026-12-20T23:00:00Z", incidentId: "au-woolworths-dc", statement: "Store POS EFTPOS lanes remain >=99% operational despite warehouse EDI outage", probability: 0.92, outcome: 1, resolvedAt: "2026-12-22T06:00:00Z", miner: "asuraproof-api-health", evaluatorId: 1842 },
  { id: "CAL-02", issuedAt: "2026-12-21T05:00:00Z", incidentId: "au-woolworths-dc", statement: "Melbourne chilled fill-rate falls below 80% within 48 hours of DC dispatch throttle", probability: 0.78, outcome: 1, resolvedAt: "2026-12-22T18:00:00Z", miner: "asuraproof-delay-risk", evaluatorId: 1791 },
  { id: "CAL-03", issuedAt: "2026-12-21T07:00:00Z", incidentId: "au-yotpo-retail", statement: "Core yotpo.com authoritative DNS or TLS certificate is compromised", probability: 0.14, outcome: 0, resolvedAt: "2026-12-21T13:00:00Z", miner: "asuraproof-email-auth", evaluatorId: 1609 },
  { id: "CAL-04", issuedAt: "2026-12-22T00:15:00Z", incidentId: "au-home-affairs", statement: "Airport SmartGate passenger processing halts due to external portal L7 flood", probability: 0.18, outcome: 0, resolvedAt: "2026-12-22T08:00:00Z", miner: "asuraproof-uptime-probe", evaluatorId: 1588 },
  { id: "CAL-05", issuedAt: "2026-12-20T04:00:00Z", incidentId: "au-nab-settlement", statement: "Queued corporate ABA batches clear in same-day RBA RITS evening settlement", probability: 0.86, outcome: 1, resolvedAt: "2026-12-20T11:30:00Z", miner: "asuraproof-ledger-match", evaluatorId: 1712 },
  { id: "CAL-06", issuedAt: "2026-12-22T02:00:00Z", incidentId: "au-auspost-edi", statement: "SYD-BNE Express medical parcel scan misses 06:00Z committed delivery window", probability: 0.81, outcome: 1, resolvedAt: "2026-12-22T08:00:00Z", miner: "asuraproof-transit-window", evaluatorId: 1873 },
  { id: "CAL-07", issuedAt: "2026-12-22T12:00:00Z", incidentId: "au-woolworths-dc", statement: "Goulburn Valley companion dairy orders decline >12% over 14-day window", probability: 0.61, outcome: null, resolvedAt: null, miner: "asuraproof-sku-stock", evaluatorId: 1904 },
  { id: "CAL-08", issuedAt: "2026-12-22T15:00:00Z", incidentId: "au-yotpo-retail", statement: "At least one exposed Australian D2C merchant files an OAIC Notifiable Data Breach notice within 30 days", probability: 0.38, outcome: null, resolvedAt: null, miner: "asuraproof-vuln-triage", evaluatorId: 1890 }
];

export function computeBrierMetrics(ledger = CALIBRATION_LEDGER) {
  const resolved = ledger.filter((r) => r.outcome === 0 || r.outcome === 1);
  const unresolved = ledger.filter((r) => r.outcome === null);
  const sumSq = resolved.reduce((acc, r) => acc + Math.pow(r.probability - r.outcome, 2), 0);
  const brier = resolved.length ? Number((sumSq / resolved.length).toFixed(4)) : null;
  const climatologyBrier = 0.25;
  const skillScore = brier !== null ? Number((1 - brier / climatologyBrier).toFixed(4)) : null;
  return {
    resolvedCount: resolved.length,
    unresolvedCount: unresolved.length,
    brierScore: brier,
    brierSkillScore: skillScore,
    note: "Lower Brier score is better (0.0000 perfect, 0.2500 uninformative 50% baseline). Unresolved forecasts are excluded until primary outcome evidence settles."
  };
}

export function simulateDetonation(targetId, durationHours = 168, customOrgName = "") {
  const hrs = [24, 168, 720].includes(Number(durationHours)) ? Number(durationHours) : 168;
  const days = hrs / 24;
  const base = DETONATE_TARGETS.find((t) => t.id === targetId) || DETONATE_TARGETS[0];
  const nonLinearScale = days === 1 ? 1.0 : (days === 7 ? 8.4 : 41.5);
  const totalAudM = Number((base.baseDailyAudM * nonLinearScale).toFixed(1));
  const title = customOrgName
    ? `Simulated ${days}-Day Disruption: ${customOrgName} via ${base.name}`
    : `${base.name} (${days === 1 ? "24 Hours" : days + " Days"})`;

  const branches = base.cascadeTemplate.map((b, idx) => {
    const prob = Number(Math.min(0.99, b.baseProb * (days === 1 ? 0.82 : (days === 7 ? 1.0 : 1.12))).toFixed(2));
    const sliceAudM = Number((totalAudM * b.impactFactor).toFixed(1));
    return {
      order: b.order,
      from: base.hub,
      to: b.to,
      targetOrg: customOrgName && idx === 0 ? `${customOrgName} (${b.org})` : b.org,
      probability: prob,
      projectedExposureAudM: sliceAudM,
      mechanism: b.note
    };
  });

  return {
    simulation: true,
    badge: "demo · simulation",
    targetId: base.id,
    title,
    durationHours: hrs,
    durationLabel: hrs === 24 ? "24 hours" : (hrs === 168 ? "7 days" : "30 days"),
    epicentre: base.hub,
    sociSector: base.sociSector,
    affectedHubs: base.affectedHubs,
    projectedTotalExposureAudM: totalAudM,
    branches,
    disclaimer: "Hypothetical dependency propagation model. Never blended into confirmed Live incident records or historical Brier scores."
  };
}

export function evaluateFootprint({ states = [], sociSectors = [], dependencies = [], orgName = "Enterprise Profile" } = {}) {
  const stSet = new Set(states.map((s) => String(s).toUpperCase()));
  const secSet = new Set(sociSectors);
  const depSet = new Set(dependencies);

  const matches = INCIDENTS.map((inc) => {
    const matchedStates = inc.affectedStates.filter((s) => stSet.has(s));
    const matchedSectors = inc.sociSectors.filter((s) => secSet.has(s));
    const sharedDeps = SHARED_INFRASTRUCTURE.filter(
      (inf) => depSet.has(inf.id) && (inf.confirmedAffected.includes(inc.id) || inf.exposed.includes(inc.id))
    ).map((inf) => inf.name);

    const direct = matchedSectors.length > 0 && matchedStates.length > 0;
    const indirect = !direct && (matchedStates.length > 0 || matchedSectors.length > 0 || sharedDeps.length > 0);
    if (!direct && !indirect) return null;

    return {
      incidentId: inc.id,
      title: inc.title,
      organisation: inc.organisation,
      severity: inc.severity,
      status: inc.status,
      exposureTier: direct ? "DIRECT_SECTOR_AND_REGION" : "INDIRECT_SUPPLY_OR_DEPENDENCY",
      matchedStates,
      matchedSectors,
      sharedDependencies: sharedDeps,
      baselineExposureAudM: inc.scenarios.baseline.revenueExposedAudM,
      whatChanged: inc.whatChanged.deltaSummary,
      recommendedAction: direct
        ? `Verify bilateral EDI/API queues with ${inc.organisation} and review SOCI Act incident reporting timers.`
        : `Monitor second-order freight, payment or SaaS dependencies (${sharedDeps.join("; ") || matchedStates.join("/")}) without assuming direct compromise.`
    };
  }).filter(Boolean);

  return {
    orgName,
    evaluatedAt: new Date().toISOString(),
    directCount: matches.filter((m) => m.exposureTier === "DIRECT_SECTOR_AND_REGION").length,
    indirectCount: matches.filter((m) => m.exposureTier !== "DIRECT_SECTOR_AND_REGION").length,
    sociObligationNote: secSet.size > 0
      ? "Under the Australian Security of Critical Infrastructure Act 2018 (SOCI Act), critical cyber incidents impacting essential availability carry a 12-hour ASD ACSC reporting obligation (72 hours for other relevant impacts)."
      : "Select one or more SOCI Act critical infrastructure sectors to map statutory reporting obligations.",
    exposures: matches
  };
}
