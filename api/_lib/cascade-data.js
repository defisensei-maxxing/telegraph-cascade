// SPDX-License-Identifier: LicenseRef-zkasuran-SAND-1.0
import { INCIDENTS, SHARED_INFRASTRUCTURE, CALIBRATION_LEDGER } from "./records.js";
export * from "./records.js";

export const AU_HUBS = {
  SYD: {
    id: "SYD",
    name: "Sydney (NSW)",
    state: "NSW",
    x: 792,
    y: 505,
    lat: -33.8688,
    lon: 151.2093,
    role: "AWS ap-southeast-2 / Port Botany / ASX",
  },
  MEL: {
    id: "MEL",
    name: "Melbourne (VIC)",
    state: "VIC",
    x: 706,
    y: 580,
    lat: -37.8136,
    lon: 144.9631,
    role: "Port of Melbourne (AUMEL) / Cold-Chain Hub",
  },
  BNE: {
    id: "BNE",
    name: "Brisbane (QLD)",
    state: "QLD",
    x: 822,
    y: 382,
    lat: -27.4705,
    lon: 153.026,
    role: "QLD Distribution / Port of Brisbane",
  },
  SUN: {
    id: "SUN",
    name: "Sunshine Coast and Stanthorpe (QLD)",
    state: "QLD",
    x: 804,
    y: 356,
    lat: -26.65,
    lon: 152.96,
    role: "Horticulture and Berry Growers Basin",
  },
  GVB: {
    id: "GVB",
    name: "Goulburn Valley (VIC)",
    state: "VIC",
    x: 718,
    y: 552,
    lat: -36.38,
    lon: 145.4,
    role: "Dairy, Fruit and Packaging Suppliers",
  },
  CBR: {
    id: "CBR",
    name: "Canberra (ACT)",
    state: "ACT",
    x: 758,
    y: 536,
    lat: -35.2809,
    lon: 149.13,
    role: "Home Affairs / Federal Gateway",
  },
  PER: {
    id: "PER",
    name: "Perth (WA)",
    state: "WA",
    x: 205,
    y: 492,
    lat: -31.9505,
    lon: 115.8605,
    role: "Fremantle Port / Western Rail",
  },
  ADL: {
    id: "ADL",
    name: "Adelaide (SA)",
    state: "SA",
    x: 600,
    y: 525,
    lat: -34.9285,
    lon: 138.6007,
    role: "Central Intermodal Corridor",
  },
  HBA: {
    id: "HBA",
    name: "Hobart (TAS)",
    state: "TAS",
    x: 726,
    y: 668,
    lat: -42.8821,
    lon: 147.3272,
    role: "Bass Strait Sea-Freight Link",
  },
  DRW: {
    id: "DRW",
    name: "Darwin (NT)",
    state: "NT",
    x: 505,
    y: 132,
    lat: -12.4634,
    lon: 130.8456,
    role: "Northern Maritime and Cable Landing",
  },
};

export const DETONATE_TARGETS = [
  {
    id: "sim-aws-syd",
    shortName: "AWS Sydney",
    name: "AWS Sydney Region (ap-southeast-2) Control-Plane Halt",
    tag: "demo · simulation",
    hub: "SYD",
    sociSector: "data-cloud",
    baseDailyAudM: 95,
    affectedHubs: ["SYD", "MEL", "BNE", "CBR", "PER", "ADL"],
    branchHubs: [["SYD"], ["MEL", "BNE"], ["CBR", "PER", "ADL"]],
    cascadeTemplate: [
      {
        order: 1,
        to: "SYD",
        org: "Single-Region SaaS, Fintech and Retail Workloads in ap-southeast-2",
        impactFactor: 0.42,
        note: "Auto-scaling, IAM token refresh and RDS multi-AZ control-plane operations stall for non-multi-region tenants.",
      },
      {
        order: 2,
        to: "MEL",
        org: "Supermarket Online Ordering, Airline Check-In Apps and Logistics Portals",
        impactFactor: 0.35,
        note: "Downstream B2B API webhooks queue; warehouse pick-waves and e-commerce checkouts fall back to degraded batch modes.",
      },
      {
        order: 3,
        to: "CBR",
        org: "APRA CPS 230 Financial Institutions and Sovereign Cloud Failover (NXT.AX)",
        impactFactor: 0.23,
        note: "Multi-day outage triggers mandatory APRA CPS 230 material incident notifications and accelerates dual-region DR spend.",
      },
    ],
  },
  {
    id: "sim-port-mel",
    shortName: "Port of Melbourne",
    name: "Port of Melbourne (AUMEL) Terminal Operating System Cyber Halt",
    tag: "demo · simulation",
    hub: "MEL",
    sociSector: "transport",
    baseDailyAudM: 44,
    affectedHubs: ["MEL", "HBA", "ADL", "SYD", "GVB"],
    branchHubs: [["MEL"], ["HBA", "GVB"], ["SYD", "ADL"]],
    cascadeTemplate: [
      {
        order: 1,
        to: "MEL",
        org: "Swanson and Webb Dock Container Stevedores (~8,600 TEU/day)",
        impactFactor: 0.45,
        note: "Straddle-carrier dispatch and truck-gate EDI halt; vessels anchor in Port Phillip Bay or bypass to Port Botany.",
      },
      {
        order: 2,
        to: "HBA",
        org: "Bass Strait Tasmanian Freight and Goulburn Valley Cold-Chain Exports",
        impactFactor: 0.32,
        note: "Tasmanian retail/medical Ro-Ro replenishment and chilled agricultural export reefers hit terminal plug-in capacity.",
      },
      {
        order: 3,
        to: "SYD",
        org: "Victorian Manufacturing, Construction Hardware and Interstate Rail (QUB.AX)",
        impactFactor: 0.23,
        note: "7-to-30-day halt starves just-in-time auto parts, medical consumables and building materials while spiking Sydney-Melbourne rail rates.",
      },
    ],
  },
  {
    id: "sim-npp-rail",
    shortName: "Instant payment gateway",
    name: "Australian Instant Payment Gateway and B2B Clearing Degradation",
    tag: "demo · simulation",
    hub: "SYD",
    sociSector: "financial",
    baseDailyAudM: 68,
    affectedHubs: ["SYD", "MEL", "BNE", "PER"],
    branchHubs: [["SYD"], ["BNE", "MEL"], ["PER"]],
    cascadeTemplate: [
      {
        order: 1,
        to: "SYD",
        org: "Real-Time PayID and Osko API Gateways",
        impactFactor: 0.4,
        note: "Instant retail and SME invoice settlement queues back to deferred batch clearing.",
      },
      {
        order: 2,
        to: "BNE",
        org: "Property Conveyancing, Payroll Aggregators and Livestock Auctions",
        impactFactor: 0.36,
        note: "Time-critical Friday settlement cut-offs slip, forcing manual escrow extensions.",
      },
      {
        order: 3,
        to: "PER",
        org: "Working-Capital Overdraft Demand and Card Acquiring Rails",
        impactFactor: 0.24,
        note: "Card rails absorb point-of-sale volume while B2B trade-credit float widens.",
      },
    ],
  },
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
    note: "Lower Brier score is better (0.0000 perfect, 0.2500 uninformative 50% baseline). Unresolved forecasts are excluded until primary outcome evidence settles.",
  };
}

export function simulateDetonation(targetId, durationHours = 168, customOrgName = "") {
  const hrs = [24, 168, 720].includes(Number(durationHours)) ? Number(durationHours) : 168;
  const days = hrs / 24;
  const base = DETONATE_TARGETS.find((t) => t.id === targetId) || DETONATE_TARGETS[0];
  const nonLinearScale = days === 1 ? 1.0 : days === 7 ? 8.4 : 41.5;
  const totalAudM = Number((base.baseDailyAudM * nonLinearScale).toFixed(1));
  const title = customOrgName
    ? `Simulated ${days}-Day Disruption: ${customOrgName} via ${base.name}`
    : `${base.name} (${days === 1 ? "24 Hours" : days + " Days"})`;

  const branches = base.cascadeTemplate.map((b, idx) => {
    const sliceAudM = Number((totalAudM * b.impactFactor).toFixed(1));
    return {
      order: b.order,
      from: base.hub,
      to: b.to,
      hubs: base.branchHubs[idx],
      targetOrg: customOrgName && idx === 0 ? `${customOrgName} (${b.org})` : b.org,
      probability: null,
      projectedExposureAudM: sliceAudM,
      mechanism: b.note,
    };
  });

  return {
    simulation: true,
    badge: "demo · simulation",
    targetId: base.id,
    title,
    durationHours: hrs,
    durationLabel: hrs === 24 ? "24 hours" : hrs === 168 ? "7 days" : "30 days",
    epicentre: base.hub,
    sociSector: base.sociSector,
    affectedHubs: base.affectedHubs,
    projectedTotalExposureAudM: totalAudM,
    basis: `Illustrative $${base.baseDailyAudM}M daily input multiplied by ${nonLinearScale} for accumulated backlog. Scenario assumptions only.`,
    branches,
    disclaimer:
      "Hypothetical dependency propagation model. Never blended into confirmed Live incident records or historical Brier scores.",
  };
}

export function evaluateFootprint(
  { states = [], sociSectors = [], dependencies = [], orgName = "Your organisation" } = {},
  incidents = INCIDENTS,
) {
  const clean = (list) =>
    new Set(
      Array.isArray(list)
        ? list
            .slice(0, 32)
            .filter((x) => typeof x === "string")
            .map((x) => x.trim().toLowerCase())
        : [],
    );
  const regions = clean(states),
    sectors = clean(sociSectors),
    suppliers = clean(dependencies);
  const exposures = [];
  for (const inc of incidents) {
    const matchedStates = inc.affectedStates.filter((st) => regions.has(st.toLowerCase()));
    const matchedSectors = inc.sociSectors.filter((s) => sectors.has(s));
    const sharedDependencies = SHARED_INFRASTRUCTURE.filter(
      (s) => s.incidentId === inc.id && suppliers.has(s.id),
    ).map((s) => s.name);
    if (!matchedStates.length && !matchedSectors.length && !sharedDependencies.length) continue;
    const direct = !!(matchedStates.length && matchedSectors.length);
    exposures.push({
      incidentId: inc.id,
      organisation: inc.organisation,
      direct,
      matchedStates,
      matchedSectors,
      sharedDependencies,
      whatChanged: inc.whatChanged.deltaSummary,
      recommendedAction: inc.unknowns[0],
      scenario: inc.scenarios.baseline,
    });
  }
  const directCount = exposures.filter((r) => r.direct).length;
  return {
    orgName: String(orgName).slice(0, 80),
    directCount,
    indirectCount: exposures.length - directCount,
    exposures,
  };
}
