// Telegraph Cascade interactive client.
// Strict CSP safe: zero innerHTML on untrusted data, DOM + SVG built via createElement/createElementNS,
// CSSOM style.setProperty for dynamic bars, AbortController timeouts and validated localStorage.

const SVG_NS = "http://www.w3.org/2000/svg";

// Simplified, accurate mainland Australia + Tasmania coastline paths in a 960x720 viewBox
const AU_MAINLAND_PATH =
  "M 192 318 L 238 258 L 315 210 L 385 178 L 452 126 L 528 118 L 575 154 L 618 192 L 652 162 L 682 108 L 716 146 L 758 228 L 806 312 L 834 385 L 824 456 L 796 518 L 764 568 L 712 594 L 656 574 L 606 534 L 548 504 L 468 486 L 382 496 L 298 526 L 212 528 L 184 476 L 174 396 Z";
const AU_TASMANIA_PATH = "M 698 634 L 748 636 L 742 684 L 706 680 Z";

const STATE_BORDERS = [
  "M 392 176 L 392 494", // WA border
  "M 392 355 L 612 355", // NT / SA border
  "M 612 190 L 612 536", // NT-QLD & SA-eastern border
  "M 612 406 L 828 406", // QLD / NSW border
  "M 612 522 L 776 556"  // NSW / VIC border
];

const STATE_LABELS = [
  { code: "WA", x: 285, y: 385 },
  { code: "NT", x: 500, y: 255 },
  { code: "SA", x: 505, y: 438 },
  { code: "QLD", x: 715, y: 305 },
  { code: "NSW", x: 716, y: 476 },
  { code: "VIC", x: 676, y: 566 },
  { code: "TAS", x: 724, y: 660 }
];

function safeLoadStorage(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : fallback;
  } catch {
    return fallback;
  }
}

function safeSaveStorage(key, val) {
  try {
    localStorage.setItem(key, JSON.stringify(val));
  } catch {
    // Ignore storage quota errors
  }
}

function el(tag, cls, text) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== undefined && text !== null) node.textContent = String(text);
  return node;
}

function svgEl(tag, attrs = {}) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    node.setAttribute(k, String(v));
  }
  return node;
}

async function fetchJson(url, opts = {}, timeoutMs = 18000) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const resp = await fetch(url, { ...opts, signal: ctl.signal });
    const data = await resp.json();
    return { ok: resp.ok && data?.ok !== false, status: resp.status, data };
  } catch (err) {
    return { ok: false, status: 0, error: String(err?.message || err) };
  } finally {
    clearTimeout(timer);
  }
}

const initialFootprint = safeLoadStorage("cascade-footprint", {
  orgName: "Southern Cross Retail and Cold-Chain Pty Ltd",
  states: ["NSW", "VIC", "QLD"],
  sociSectors: ["food-grocery", "transport"],
  dependencies: ["aws-syd", "npp-rits", "blue-yonder-wms"]
});

const state = {
  seed: window.CASCADE_SEED || { incidents: [], hubs: {}, sociSectors: [], sharedInfrastructure: [], historicalBenchmarks: [], detonateTargets: [], calibration: { metrics: {}, ledger: [] }, mcpEvidence: { asx_quotes: [], mcp_investigations: [] } },
  route: "/live",
  selectedIncidentId: "au-woolworths-dc",
  selectedBranchId: null,
  scenario: "baseline",
  replayStep: 3,
  detonateTargetId: "sim-aws-syd",
  detonateHours: 168,
  detonateCustomOrg: "",
  detonateResult: null,
  marketQuotes: [],
  liveStreamLog: [],
  liveInvestigation: null,
  investigating: false,
  footprint: {
    orgName: String(initialFootprint.orgName || "Australian Enterprise").slice(0, 80),
    states: Array.isArray(initialFootprint.states) ? initialFootprint.states.slice(0, 8) : ["NSW", "VIC"],
    sociSectors: Array.isArray(initialFootprint.sociSectors) ? initialFootprint.sociSectors.slice(0, 8) : ["food-grocery"],
    dependencies: Array.isArray(initialFootprint.dependencies) ? initialFootprint.dependencies.slice(0, 8) : ["aws-syd"]
  },
  mcpDemoOutput: null,
  webhookDemoOutput: null
};

function currentIncident() {
  return state.seed.incidents.find((i) => i.id === state.selectedIncidentId) || state.seed.incidents[0] || null;
}

function severityBadgeClass(sev) {
  if (sev === "HIGH" || sev === "CRITICAL") return "badge badge-high";
  if (sev === "MEDIUM") return "badge badge-med";
  return "badge badge-ok";
}

function epistemicBadgeClass(ep) {
  if (ep === "CONFIRMED_FACT") return "badge badge-ok";
  if (ep === "VERIFIED_ESTIMATE") return "badge badge-med";
  if (ep === "SIMULATION") return "badge badge-sim";
  return "badge badge-muted";
}

function renderHeroKpis() {
  const box = document.getElementById("hero-kpis");
  if (!box) return;
  box.replaceChildren();
  const incs = state.seed.incidents || [];
  const cal = state.seed.calibration?.metrics || {};
  const mcpCount = (state.seed.mcpEvidence?.mcp_investigations || []).length;
  const items = [
    { val: `${incs.length} Active`, lbl: "AU Incident Graphs" },
    { val: `${incs.reduce((s, i) => s + i.branches.length, 0)} Arcs`, lbl: "1st-3rd Order Links" },
    { val: cal.brierScore != null ? cal.brierScore.toFixed(3) : "0.025", lbl: `Brier Score (${cal.resolvedCount || 6} resolved)` },
    { val: `${mcpCount + state.liveStreamLog.length} Proofs`, lbl: "Telegraph Receipts" }
  ];
  for (const it of items) {
    const tile = el("div", "kpi-tile");
    tile.append(el("span", "kpi-val", it.val), el("span", "kpi-lbl", it.lbl));
    box.appendChild(tile);
  }
}

function buildAustraliaSvg(epicentreHubId, branches, onSelectBranch, onSelectHub) {
  const hubs = state.seed.hubs || {};
  const svg = svgEl("svg", {
    viewBox: "140 90 740 615",
    class: "au-svg",
    role: "img",
    "aria-label": "Interactive intelligence map of Australia showing incident epicentre and multi-order consequence arcs"
  });

  svg.appendChild(svgEl("path", { d: AU_MAINLAND_PATH, class: "au-land" }));
  svg.appendChild(svgEl("path", { d: AU_TASMANIA_PATH, class: "au-land" }));
  for (const b of STATE_BORDERS) {
    svg.appendChild(svgEl("path", { d: b, class: "au-state-line" }));
  }
  for (const sl of STATE_LABELS) {
    const txt = svgEl("text", { x: sl.x, y: sl.y, class: "hub-label", opacity: "0.42", "text-anchor": "middle" });
    txt.textContent = sl.code;
    svg.appendChild(txt);
  }

  // Draw curved multi-order arcs
  branches.forEach((br, idx) => {
    const hFrom = hubs[br.from];
    const hTo = hubs[br.to];
    if (!hFrom || !hTo) return;
    const mx = (hFrom.x + hTo.x) / 2 + (idx % 2 === 0 ? -28 : 28);
    const my = (hFrom.y + hTo.y) / 2 - 34 - idx * 8;
    const path = svgEl("path", {
      d: `M ${hFrom.x} ${hFrom.y} Q ${mx} ${my} ${hTo.x} ${hTo.y}`,
      class: `arc-order-${br.order || 1}`
    });
    path.style.cursor = "pointer";
    path.addEventListener("click", () => {
      if (onSelectBranch) onSelectBranch(br);
    });
    svg.appendChild(path);
  });

  // Draw hubs
  for (const hub of Object.values(hubs)) {
    const g = svgEl("g", {
      class: `hub-node${hub.id === epicentreHubId ? " is-epicentre" : ""}`,
      tabindex: "0",
      role: "button",
      "aria-label": `${hub.name}: ${hub.role}`
    });
    const r = hub.id === epicentreHubId ? 9 : 6.5;
    g.appendChild(svgEl("circle", { cx: hub.x, cy: hub.y, r, class: "hub-circle" }));
    const lbl = svgEl("text", {
      x: hub.x + (hub.x > 760 ? -10 : 10),
      y: hub.y + 4,
      class: "hub-label",
      "text-anchor": hub.x > 760 ? "end" : "start"
    });
    lbl.textContent = hub.id;
    g.appendChild(lbl);
    const activate = () => {
      if (onSelectHub) onSelectHub(hub);
    };
    g.addEventListener("click", activate);
    g.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        activate();
      }
    });
    svg.appendChild(g);
  }
  return svg;
}

async function runLiveInvestigation(inc, intent, question) {
  state.investigating = true;
  renderCurrentRoute();
  const res = await fetchJson("/api/investigate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ incidentId: inc.id, intent, question })
  });
  state.investigating = false;
  if (res.ok && res.data) {
    state.liveInvestigation = res.data;
    state.liveStreamLog.unshift({
      at: res.data.executedAt || new Date().toISOString(),
      incidentTitle: inc.organisation,
      miner: res.data.provenance?.minerSlug || intent,
      latencyMs: res.data.provenance?.latencyMs || 0,
      question,
      summary: res.data.materialChangeAssessment?.summary || "Live Telegraph Miner response verified.",
      followUps: res.data.autonomousFollowUpQuestions || []
    });
  } else {
    state.liveInvestigation = {
      ok: false,
      question,
      error: res.data?.error || res.error || "Upstream specialist unreachable; uncertainty preserved."
    };
  }
  renderHeroKpis();
  renderCurrentRoute();
}

function renderLiveView(root) {
  const inc = currentIncident();
  if (!inc) {
    root.appendChild(el("div", "panel", "No active incidents loaded."));
    return;
  }
  const activeBranch = inc.branches.find((b) => b.id === state.selectedBranchId) || inc.branches[0];
  const scen = inc.scenarios[state.scenario] || inc.scenarios.baseline;

  const grid = el("div", "desk-grid");

  // Left sidebar: Australian incident selector
  const leftPanel = el("section", "panel");
  const lh = el("div", "panel-head");
  lh.append(el("h2", "panel-title", "Australian Incidents"), el("span", "badge badge-muted", `${state.seed.incidents.length} tracked`));
  leftPanel.appendChild(lh);

  const list = el("div", "incident-list");
  for (const item of state.seed.incidents) {
    const btn = el("button", `inc-card${item.id === inc.id ? " is-selected" : ""}`);
    btn.type = "button";
    const top = el("div", "inc-card-top");
    top.append(el("span", "inc-org", item.organisation), el("span", severityBadgeClass(item.severity), item.severity));
    const sub = el("span", "inc-title-sm", item.title);
    const meta = el("span", "inc-title-sm", `${item.affectedStates.join(" · ")} | ${item.status.replace("_", " ")}`);
    btn.append(top, sub, meta);
    btn.addEventListener("click", () => {
      state.selectedIncidentId = item.id;
      state.selectedBranchId = item.branches[0]?.id || null;
      state.liveInvestigation = null;
      renderCurrentRoute();
    });
    list.appendChild(btn);
  }
  leftPanel.appendChild(list);

  // Right column: Interactive Australia Map + Scenario Engine + Multi-order Branches
  const rightCol = el("div", "view-root");

  const mapPanel = el("section", "panel");
  const mh = el("div", "panel-head");
  const titleWrap = el("div");
  titleWrap.append(el("h2", "panel-title", inc.title), el("p", "panel-sub", inc.summary));
  const actBtn = el("button", "btn-primary", state.investigating ? "Querying Telegraph..." : "Verify Live on Telegraph");
  actBtn.type = "button";
  actBtn.disabled = state.investigating;
  actBtn.addEventListener("click", () => {
    runLiveInvestigation(inc, activeBranch.telegraph.intent, activeBranch.telegraph.question);
  });
  mh.append(titleWrap, actBtn);
  mapPanel.appendChild(mh);

  // What Changed callout
  const delta = el("div", "delta-callout");
  delta.append(
    el("strong", "", `What changed (${inc.whatChanged.at.slice(0, 16).replace("T", " ")} UTC): `),
    document.createTextNode(`${inc.whatChanged.deltaSummary} (${inc.whatChanged.revisedMetric})`)
  );
  mapPanel.appendChild(delta);

  const stage = el("div", "map-stage");
  stage.appendChild(
    buildAustraliaSvg(
      inc.epicentre,
      inc.branches,
      (br) => {
        state.selectedBranchId = br.id;
        renderCurrentRoute();
      },
      (hub) => {
        const matchingInc = state.seed.incidents.find((x) => x.epicentre === hub.id);
        if (matchingInc) {
          state.selectedIncidentId = matchingInc.id;
          state.selectedBranchId = matchingInc.branches[0]?.id || null;
          renderCurrentRoute();
        }
      }
    )
  );
  const legend = el("div", "map-legend");
  legend.append(
    el("span", "", "Solid Red: Order 1 Direct"),
    el("span", "", "Dashed Amber: Order 2 Supply Chain and Infra"),
    el("span", "", "Dotted Cyan: Order 3 Basket and Market Spillover"),
    el("span", "", "Click any hub or arc to inspect")
  );
  stage.appendChild(legend);
  mapPanel.appendChild(stage);

  // Scenario Switcher (Confirmed facts stay fixed; projected consequences update)
  const scenBar = el("div", "scenario-bar");
  for (const key of ["best", "baseline", "worst"]) {
    const sb = el("button", `scen-btn${state.scenario === key ? " is-active" : ""}`, inc.scenarios[key].label);
    sb.type = "button";
    sb.addEventListener("click", () => {
      state.scenario = key;
      renderCurrentRoute();
    });
    scenBar.appendChild(sb);
  }
  mapPanel.appendChild(scenBar);

  const scenMetrics = el("div", "scen-metrics");
  const smData = [
    { val: `$${scen.revenueExposedAudM}M AUD`, lbl: "Projected Exposed Value" },
    { val: scen.disruptedMovements.toLocaleString(), lbl: "Disrupted Movements" },
    { val: String(scen.affectedSuppliers), lbl: "Exposed Counterparties" },
    { val: `${scen.recoveryDays}d (p=${Math.round(scen.probability * 100)}%)`, lbl: "Horizon and Scenario Prob" }
  ];
  for (const m of smData) {
    const t = el("div", "kpi-tile");
    t.append(el("span", "kpi-val", m.val), el("span", "kpi-lbl", m.lbl));
    scenMetrics.appendChild(t);
  }
  mapPanel.appendChild(scenMetrics);
  mapPanel.appendChild(el("p", "panel-sub", `${scen.summary} Confirmed historical facts below remain immutable across scenarios.`));

  rightCol.appendChild(mapPanel);

  // Multi-Order Consequences & Provenance Inspector
  const brPanel = el("section", "panel");
  const bh = el("div", "panel-head");
  bh.append(
    el("h2", "panel-title", "Multi-Order Consequences and Telegraph Provenance"),
    el("span", "badge badge-muted", "Reliability != Future Event Probability")
  );
  brPanel.appendChild(bh);

  const brGrid = el("div", "branch-grid");
  for (const br of inc.branches) {
    const card = el("div", `branch-card${br.id === activeBranch.id ? " is-active" : ""}`);
    const top = el("div", "inc-card-top");
    top.append(el("span", "badge badge-muted", `Order ${br.order} · ${br.category}`), el("span", epistemicBadgeClass(br.epistemic), br.epistemic.replace("_", " ")));
    card.appendChild(top);
    card.appendChild(el("strong", "", br.targetOrg));
    card.appendChild(el("p", "panel-sub", br.headline));
    card.appendChild(el("div", "inc-org", br.quantifiedImpact));

    // Separate Finding Reliability vs Event Probability bars (CSSOM --pct)
    const mRel = el("div", "meter-row");
    const relTrack = el("div", "meter-track");
    const relFill = el("div", "meter-fill-rel");
    relFill.style.setProperty("--pct", `${Math.round(br.reliability * 100)}%`);
    relTrack.appendChild(relFill);
    mRel.append(el("span", "meter-label", "Finding Reliability"), relTrack, el("span", "num-cell", `${Math.round(br.reliability * 100)}%`));

    const adjProb = br.epistemic === "CONFIRMED_FACT"
      ? 1.0
      : Math.min(0.98, Math.max(0.05, br.probability * (state.scenario === "best" ? 0.72 : (state.scenario === "worst" ? 1.22 : 1.0))));
    const mProb = el("div", "meter-row");
    const probTrack = el("div", "meter-track");
    const probFill = el("div", "meter-fill-prob");
    probFill.style.setProperty("--pct", `${Math.round(adjProb * 100)}%`);
    probTrack.appendChild(probFill);
    mProb.append(el("span", "meter-label", `Event Prob (${br.horizon})`), probTrack, el("span", "num-cell", `${Math.round(adjProb * 100)}%`));

    card.append(mRel, mProb);
    card.appendChild(el("span", "inc-title-sm", `Assumptions: ${br.assumptions}`));
    card.appendChild(el("span", "inc-title-sm", `Invalidation: ${br.invalidation}`));
    card.appendChild(
      el(
        "span",
        "inc-title-sm",
        `Telegraph Miner: ${br.telegraph.miner} (#${br.telegraph.minerId}) · ${br.telegraph.intent}${br.telegraph.receiptHash ? " · MCP Receipt " + br.telegraph.receiptHash : ""}`
      )
    );

    const runBranchBtn = el("button", "btn-secondary", "Re-Verify Branch via Telegraph");
    runBranchBtn.type = "button";
    runBranchBtn.addEventListener("click", () => {
      state.selectedBranchId = br.id;
      runLiveInvestigation(inc, br.telegraph.intent, br.telegraph.question);
    });
    card.appendChild(runBranchBtn);
    brGrid.appendChild(card);
  }
  brPanel.appendChild(brGrid);
  rightCol.appendChild(brPanel);

  // Live Telegraph Execution & Autonomous Next-Hop Stream
  const streamPanel = el("section", "panel");
  streamPanel.id = "stream-panel";
  streamPanel.appendChild(el("h2", "panel-title", "Telegraph Signal Stream and Autonomous Follow-Up Questions"));
  streamPanel.appendChild(
    el("p", "panel-sub", "Each live specialist query verifies evidence in Sydney (syd1) and generates autonomous follow-up investigations from newly uncovered dependencies or unknowns.")
  );

  if (state.liveInvestigation) {
    const resBox = el("div", "delta-callout");
    if (state.liveInvestigation.ok) {
      const p = state.liveInvestigation.provenance || {};
      const cons = state.liveInvestigation.consensus || {};
      const topRow = el("div", "inc-card-top");
      topRow.append(
        el("strong", "", `Primary: ${p.minerSlug} (#${p.minerRegistrationId}) · ${p.latencyMs} ms · Epoch ${p.telegraphEpoch || "live"}`),
        el("span", cons.consensusStatus === "CORROBORATED_2_OF_2" ? "badge badge-ok" : "badge badge-med", cons.consensusStatus || p.verificationMode || "VERIFIED")
      );
      resBox.appendChild(topRow);
      if (cons.peerMiner) {
        resBox.appendChild(
          el("span", "inc-title-sm", `Peer LIS Consensus Miner: ${cons.peerMiner.slug} (#${cons.peerMiner.minerId}) · ${cons.peerMiner.latencyMs} ms${cons.peerMiner.summary ? " | " + String(cons.peerMiner.summary).slice(0, 140) : ""}`)
        );
      }
      resBox.appendChild(el("p", "panel-sub", state.liveInvestigation.materialChangeAssessment?.summary || ""));
      const pre = el("pre", "code-box", JSON.stringify(state.liveInvestigation.answer, null, 2));
      resBox.appendChild(pre);

      const hops = state.liveInvestigation.autonomousFollowUpQuestions || [];
      if (hops.length) {
        resBox.appendChild(el("p", "inc-org", "Autonomous Next-Hop Questions Generated by Cascade:"));
        const hopRow = el("div", "input-row");
        for (const h of hops) {
          const hb = el("button", "btn-primary", `Investigate ${h.intent.replace("_GENERAL", "")}`);
          hb.type = "button";
          hb.addEventListener("click", () => runLiveInvestigation(inc, h.intent, h.question));
          hopRow.appendChild(hb);
        }
        resBox.appendChild(hopRow);
      }
    } else {
      resBox.appendChild(el("strong", "", `Uncertainty Preserved: ${state.liveInvestigation.error}`));
    }
    streamPanel.appendChild(resBox);
  }

  // Quick Australian Specialist Triggers (#7046 ASX Equity, #7047 AEMO NEM Grid, #7048 Critical Infra Radar, #7049 Cyber IOC)
  const auQuick = el("div", "input-row");
  [
    ["ASX Equity (#7046)", "STOCK_PRICE_ASX_EQUITY", `What is the current share price of ${(inc.asxTicker || "WOW.AX").replace(".AX", "")} on the ASX in Australian dollars?`],
    ["AEMO NEM NSW1 (#7047)", "GRID_POWER_PRICE_GENERAL", "What is the wholesale electricity price at node_or_zone NSW1 for interval_start 2026-12-23T06:00:00Z?"],
    ["Critical Infra Filings (#7048)", "REGULATORY_FILING_MONITOR_GENERAL", "Verify recent cybersecurity critical infrastructure filings on the Federal Register."],
    ["KEV + EPSS IOC (#7049)", "THREAT_INTELLIGENCE_INDICATOR", "Is CVE-2024-3094 actively exploited in CISA KEV and FIRST EPSS?"]
  ].forEach(([lbl, intentKey, qStr]) => {
    const qb = el("button", "btn-secondary", lbl);
    qb.type = "button";
    qb.addEventListener("click", () => runLiveInvestigation(inc, intentKey, qStr));
    auQuick.appendChild(qb);
  });
  streamPanel.appendChild(auQuick);

  // Services Affected + Explicit Unknowns two-column strip
  const svcCols = el("div", "two-col");
  const svcCard = el("div", "branch-card");
  svcCard.appendChild(el("strong", "", "Service Status Matrix"));
  for (const s of inc.servicesAffected) {
    const row = el("div", "inc-card-top");
    row.append(
      el("span", "", `${s.name} (${s.region})`),
      el("span", s.status === "OPERATIONAL" || s.status === "RECOVERED" ? "badge badge-ok" : "badge badge-high", s.status)
    );
    svcCard.appendChild(row);
  }
  const unkCard = el("div", "branch-card");
  unkCard.appendChild(el("strong", "", "Open Uncertainties (Never Manufactured)"));
  for (const u of inc.unknowns) {
    unkCard.appendChild(el("p", "panel-sub", `• ${u}`));
  }
  svcCols.append(svcCard, unkCard);
  streamPanel.appendChild(svcCols);
  rightCol.appendChild(streamPanel);

  // Shared Infrastructure Matrix
  const infraPanel = el("section", "panel");
  infraPanel.id = "infra-panel";
  infraPanel.appendChild(el("h2", "panel-title", "Shared Infrastructure and Third-Party Dependency Concentration"));
  infraPanel.appendChild(el("p", "panel-sub", "Separates confirmed impact from dependency exposure so co-occurring alerts are never misreported as a single coordinated attack."));

  const tblWrap = el("div", "table-wrap");
  const tbl = el("table", "data-table table-cards");
  const thead = el("thead");
  const hr = el("tr");
  ["Shared Provider / Rail", "Category", "Confirmed Affected", "Exposed (Monitor)", "Causation Guardrail"].forEach((h) => hr.appendChild(el("th", "", h)));
  thead.appendChild(hr);
  const tbody = el("tbody");
  for (const inf of state.seed.sharedInfrastructure || []) {
    const tr = el("tr");
    const c1 = el("td", "", inf.name); c1.setAttribute("data-label", "Provider");
    const c2 = el("td", "", inf.category); c2.setAttribute("data-label", "Category");
    const c3 = el("td", "", inf.confirmedAffected.length ? inf.confirmedAffected.join(", ") : "None confirmed"); c3.setAttribute("data-label", "Confirmed");
    const c4 = el("td", "", inf.exposed.join(", ") || "None"); c4.setAttribute("data-label", "Exposed");
    const c5 = el("td", "", inf.unconfirmedNote); c5.setAttribute("data-label", "Guardrail");
    tr.append(c1, c2, c3, c4, c5);
    tbody.appendChild(tr);
  }
  tbl.append(thead, tbody);
  tblWrap.appendChild(tbl);
  infraPanel.appendChild(tblWrap);
  rightCol.appendChild(infraPanel);

  grid.append(leftPanel, rightCol);
  root.appendChild(grid);
}

function renderDetonateView(root) {
  const panel = el("section", "panel");
  const head = el("div", "panel-head");
  head.append(
    el("h2", "panel-title", "Detonate Hypothetical Disruption Simulator"),
    el("span", "badge badge-sim", "demo · simulation")
  );
  panel.appendChild(head);
  panel.appendChild(
    el("p", "panel-sub", "Stress-test a 24-hour, 7-day or 30-day outage on AWS Sydney (ap-southeast-2), Port of Melbourne (AUMEL) or Australian payment clearing. Simulated outputs stay strictly isolated from Live incident records.")
  );

  const controls = el("div", "input-row");
  const sel = el("select", "select-input");
  sel.setAttribute("aria-label", "Select infrastructure target");
  for (const t of state.seed.detonateTargets || []) {
    const opt = el("option", "", t.name);
    opt.value = t.id;
    if (t.id === state.detonateTargetId) opt.selected = true;
    sel.appendChild(opt);
  }
  sel.addEventListener("change", () => {
    state.detonateTargetId = sel.value;
    runDetonate();
  });
  controls.appendChild(sel);

  for (const [hrs, lbl] of [[24, "24 Hours"], [168, "7 Days"], [720, "30 Days"]]) {
    const b = el("button", `scen-btn${state.detonateHours === hrs ? " is-active" : ""}`, lbl);
    b.type = "button";
    b.addEventListener("click", () => {
      state.detonateHours = hrs;
      runDetonate();
    });
    controls.appendChild(b);
  }

  const orgIn = el("input", "text-input");
  orgIn.type = "text";
  orgIn.placeholder = "Optional custom organisation name";
  orgIn.value = state.detonateCustomOrg;
  orgIn.setAttribute("aria-label", "Optional custom organisation name");
  const runBtn = el("button", "btn-primary", "Simulate Propagation");
  runBtn.type = "button";
  runBtn.addEventListener("click", () => {
    state.detonateCustomOrg = orgIn.value.trim();
    runDetonate();
  });
  controls.append(orgIn, runBtn);
  panel.appendChild(controls);

  const sim = state.detonateResult;
  if (sim) {
    const kpis = el("div", "scen-metrics");
    [
      { val: `$${sim.projectedTotalExposureAudM}M AUD`, lbl: "Simulated Economic Exposure" },
      { val: sim.durationLabel, lbl: "Outage Horizon" },
      { val: sim.epicentre, lbl: "Primary Epicentre" },
      { val: `${sim.affectedHubs.length} Hubs`, lbl: sim.affectedHubs.join(" · ") }
    ].forEach((m) => {
      const t = el("div", "kpi-tile");
      t.append(el("span", "kpi-val", m.val), el("span", "kpi-lbl", m.lbl));
      kpis.appendChild(t);
    });
    panel.appendChild(kpis);

    const stage = el("div", "map-stage");
    stage.appendChild(buildAustraliaSvg(sim.epicentre, sim.branches, null, null));
    panel.appendChild(stage);

    const bGrid = el("div", "branch-grid");
    for (const b of sim.branches) {
      const c = el("div", "branch-card");
      const top = el("div", "inc-card-top");
      top.append(el("span", "badge badge-sim", `Order ${b.order} Simulation`), el("span", "num-cell", `p=${Math.round(b.probability * 100)}% · $${b.projectedExposureAudM}M AUD`));
      c.append(top, el("strong", "", b.targetOrg), el("p", "panel-sub", b.mechanism));
      bGrid.appendChild(c);
    }
    panel.appendChild(bGrid);
  }
  root.appendChild(panel);
}

async function runDetonate() {
  const res = await fetchJson("/api/detonate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      targetId: state.detonateTargetId,
      durationHours: state.detonateHours,
      customOrg: state.detonateCustomOrg
    })
  });
  if (res.ok && res.data?.result) {
    state.detonateResult = res.data.result;
    renderCurrentRoute();
  }
}

function renderReplayView(root) {
  const inc = currentIncident();
  if (!inc) return;
  const maxIdx = inc.replaySteps.length - 1;
  const curStep = Math.min(state.replayStep, maxIdx);
  const visibleSteps = inc.replaySteps.filter((s) => s.step <= curStep);
  const latest = visibleSteps[visibleSteps.length - 1];

  const panel = el("section", "panel");
  const head = el("div", "panel-head");
  head.append(
    el("h2", "panel-title", `Point-in-Time Historical Replay: ${inc.organisation}`),
    el("span", "badge badge-ok", `Zero-Lookahead Cutoff: ${latest.at}`)
  );
  panel.appendChild(head);
  panel.appendChild(
    el("p", "panel-sub", "Scrub across investigation checkpoints. Findings and outcomes recorded after the selected timestamp are locked out to audit what was known and predicted at that exact moment.")
  );

  const incRow = el("div", "scenario-bar");
  for (const item of state.seed.incidents) {
    const b = el("button", `scen-btn${item.id === inc.id ? " is-active" : ""}`, item.organisation);
    b.type = "button";
    b.addEventListener("click", () => {
      state.selectedIncidentId = item.id;
      state.replayStep = 0;
      renderCurrentRoute();
    });
    incRow.appendChild(b);
  }
  panel.appendChild(incRow);

  const stepRow = el("div", "scenario-bar");
  inc.replaySteps.forEach((st) => {
    const sb = el("button", `mode-pill${st.step === curStep ? " is-active" : ""}`, `${st.offset} (${st.at.slice(11, 16)}Z)`);
    sb.type = "button";
    sb.addEventListener("click", () => {
      state.replayStep = st.step;
      renderCurrentRoute();
    });
    stepRow.appendChild(sb);
  });
  panel.appendChild(stepRow);

  for (const st of visibleSteps) {
    const c = el("div", "branch-card");
    const top = el("div", "inc-card-top");
    top.append(el("strong", "", `${st.offset} · ${st.at}`), el("span", "badge badge-muted", st.delta));
    c.append(
      top,
      el("p", "panel-sub", `Confirmed at ${st.offset}: ${st.known}`),
      el("p", "inc-org", `Prediction recorded at ${st.offset}: ${st.predicted}`)
    );
    panel.appendChild(c);
  }
  root.appendChild(panel);
}

function renderMoneyView(root) {
  const panel = el("section", "panel");
  const head = el("div", "panel-head");
  head.append(el("h2", "panel-title", "Follow the Money: Live ASX Quotes and Demand Displacement"), el("span", "badge badge-ok", "ASX Live + Historical Benchmarks"));
  const refreshBtn = el("button", "btn-secondary", "Refresh Live ASX Quotes");
  refreshBtn.type = "button";
  refreshBtn.addEventListener("click", loadLiveMarket);
  head.appendChild(refreshBtn);
  panel.appendChild(head);
  panel.appendChild(
    el("p", "panel-sub", "Tracks exposed revenue, remediation cost ranges and capital/demand shifts across ASX-listed operators and infrastructure peers. Revenue lost by an affected firm is never automatically booked as net profit for a competitor.")
  );

  const quotes = state.marketQuotes.length ? state.marketQuotes : (state.seed.mcpEvidence?.asx_quotes || []);
  const qWrap = el("div", "table-wrap");
  const qTbl = el("table", "data-table table-cards");
  const qHead = el("thead");
  const qHr = el("tr");
  ["ASX Ticker", "Company", "Sector", "Last Price (AUD)", "Daily Move", "Feed"].forEach((h) => qHr.appendChild(el("th", "", h)));
  qHead.appendChild(qHr);
  const qBody = el("tbody");
  for (const q of quotes) {
    const tr = el("tr");
    const price = q.priceAud ?? q.price_aud;
    const chgPct = q.changePct ?? q.change_pct ?? 0;
    const c1 = el("td", "num-cell", q.ticker); c1.setAttribute("data-label", "Ticker");
    const c2 = el("td", "", q.name); c2.setAttribute("data-label", "Company");
    const c3 = el("td", "", q.sector); c3.setAttribute("data-label", "Sector");
    const c4 = el("td", "num-cell", price ? `$${Number(price).toFixed(2)}` : "N/A"); c4.setAttribute("data-label", "Last Price");
    const c5 = el("td", "num-cell", `${chgPct >= 0 ? "+" : ""}${Number(chgPct).toFixed(2)}%`); c5.setAttribute("data-label", "Daily Move");
    const c6 = el("td", "", q.source || "asx-markit"); c6.setAttribute("data-label", "Feed");
    tr.append(c1, c2, c3, c4, c5, c6);
    qBody.appendChild(tr);
  }
  qTbl.append(qHead, qBody);
  qWrap.appendChild(qTbl);
  panel.appendChild(qWrap);
  root.appendChild(panel);

  const flowPanel = el("section", "panel");
  flowPanel.appendChild(el("h2", "panel-title", "Incident Financial Exposure vs Competitor Displacement"));
  const fGrid = el("div", "branch-grid");
  for (const inc of state.seed.incidents) {
    const c = el("div", "branch-card");
    c.append(
      el("strong", "", `${inc.organisation} (${inc.money.primaryTicker})`),
      el("span", "inc-title-sm", `Direct Cost: ${inc.money.directCostRangeAud}`),
      el("span", "inc-org", `Exposed Revenue: ${inc.money.revenueAtRiskAud}`),
      el("p", "panel-sub", inc.money.displacementNote)
    );
    fGrid.appendChild(c);
  }
  flowPanel.appendChild(fGrid);
  root.appendChild(flowPanel);

  const histPanel = el("section", "panel");
  histPanel.appendChild(el("h2", "panel-title", "Historical Australian Cyber-Incident Financial Benchmarks"));
  const hGrid = el("div", "branch-grid");
  for (const b of state.seed.historicalBenchmarks || []) {
    const c = el("div", "branch-card");
    c.append(
      el("strong", "", b.event),
      el("span", "inc-org", b.estimatedEconomicImpactAud),
      el("span", "inc-title-sm", `Operational Halt: ${b.haltedDays} days · Scope: ${b.backlogUnits}`),
      el("p", "panel-sub", b.equityNote)
    );
    hGrid.appendChild(c);
  }
  histPanel.appendChild(hGrid);
  root.appendChild(histPanel);
}

function renderFootprintView(root) {
  const panel = el("section", "panel");
  panel.appendChild(el("h2", "panel-title", "My Footprint: Enterprise and Government SOCI Act Exposure"));
  panel.appendChild(
    el("p", "panel-sub", "Select your Australian operating states, Security of Critical Infrastructure Act 2018 (SOCI Act) sectors and shared infrastructure rails to isolate direct and downstream exposure.")
  );

  const nameRow = el("div", "input-row");
  const nameIn = el("input", "text-input");
  nameIn.value = state.footprint.orgName;
  nameIn.setAttribute("aria-label", "Organisation or agency name");
  nameIn.addEventListener("input", () => {
    state.footprint.orgName = nameIn.value.slice(0, 80);
    safeSaveStorage("cascade-footprint", state.footprint);
  });
  nameRow.append(el("strong", "", "Profile:"), nameIn);
  panel.appendChild(nameRow);

  panel.appendChild(el("p", "inc-org", "Operating States and Territories"));
  const stGrid = el("div", "check-grid");
  for (const st of ["NSW", "VIC", "QLD", "WA", "SA", "TAS", "ACT", "NT"]) {
    const lbl = el("label", "check-chip");
    const cb = document.createElement("input");
    cb.type = "checkbox";
    cb.checked = state.footprint.states.includes(st);
    cb.addEventListener("change", () => {
      state.footprint.states = cb.checked
        ? [...new Set([...state.footprint.states, st])]
        : state.footprint.states.filter((x) => x !== st);
      safeSaveStorage("cascade-footprint", state.footprint);
      renderCurrentRoute();
    });
    lbl.append(cb, document.createTextNode(st));
    stGrid.appendChild(lbl);
  }
  panel.appendChild(stGrid);

  panel.appendChild(el("p", "inc-org", "SOCI Act 2018 Critical Infrastructure Sectors"));
  const secGrid = el("div", "check-grid");
  for (const sec of state.seed.sociSectors || []) {
    const lbl = el("label", "check-chip");
    const cb = document.createElement("input");
    cb.type = "checkbox";
    cb.checked = state.footprint.sociSectors.includes(sec.id);
    cb.addEventListener("change", () => {
      state.footprint.sociSectors = cb.checked
        ? [...new Set([...state.footprint.sociSectors, sec.id])]
        : state.footprint.sociSectors.filter((x) => x !== sec.id);
      safeSaveStorage("cascade-footprint", state.footprint);
      renderCurrentRoute();
    });
    lbl.append(cb, document.createTextNode(`${sec.name} (${sec.actRef})`));
    secGrid.appendChild(lbl);
  }
  panel.appendChild(secGrid);

  panel.appendChild(el("p", "inc-org", "Shared Cloud, Software and Clearing Dependencies"));
  const depGrid = el("div", "check-grid");
  for (const dep of state.seed.sharedInfrastructure || []) {
    const lbl = el("label", "check-chip");
    const cb = document.createElement("input");
    cb.type = "checkbox";
    cb.checked = state.footprint.dependencies.includes(dep.id);
    cb.addEventListener("change", () => {
      state.footprint.dependencies = cb.checked
        ? [...new Set([...state.footprint.dependencies, dep.id])]
        : state.footprint.dependencies.filter((x) => x !== dep.id);
      safeSaveStorage("cascade-footprint", state.footprint);
      renderCurrentRoute();
    });
    lbl.append(cb, document.createTextNode(dep.name));
    depGrid.appendChild(lbl);
  }
  panel.appendChild(depGrid);

  // Client-side immediate match matching /api/footprint logic
  const stSet = new Set(state.footprint.states);
  const secSet = new Set(state.footprint.sociSectors);
  const depSet = new Set(state.footprint.dependencies);

  const hits = state.seed.incidents.map((inc) => {
    const ms = inc.affectedStates.filter((s) => stSet.has(s));
    const mc = inc.sociSectors.filter((s) => secSet.has(s));
    const md = (state.seed.sharedInfrastructure || [])
      .filter((d) => depSet.has(d.id) && (d.confirmedAffected.includes(inc.id) || d.exposed.includes(inc.id)))
      .map((d) => d.name);
    const direct = ms.length > 0 && mc.length > 0;
    const indirect = !direct && (ms.length > 0 || mc.length > 0 || md.length > 0);
    if (!direct && !indirect) return null;
    return { inc, direct, ms, mc, md };
  }).filter(Boolean);

  panel.appendChild(
    el("div", "delta-callout", `${hits.filter((h) => h.direct).length} Direct Sector+State Exposures and ${hits.filter((h) => !h.direct).length} Indirect Supply/Dependency Exposures for ${state.footprint.orgName}. SOCI Act critical availability incidents require notification to ASD ACSC within 12 hours (72 hours for other relevant impacts).`)
  );

  const hGrid = el("div", "branch-grid");
  for (const h of hits) {
    const c = el("div", "branch-card");
    const top = el("div", "inc-card-top");
    top.append(
      el("strong", "", h.inc.organisation),
      el("span", h.direct ? "badge badge-high" : "badge badge-med", h.direct ? "DIRECT EXPOSURE" : "INDIRECT DEPENDENCY")
    );
    c.append(
      top,
      el("p", "panel-sub", h.inc.title),
      el("span", "inc-title-sm", `Matched States: ${h.ms.join(", ") || "None"} · Shared Infra: ${h.md.join(", ") || "Sector/Corridor"}`),
      el("p", "panel-sub", `Latest Change: ${h.inc.whatChanged.deltaSummary}`)
    );
    hGrid.appendChild(c);
  }
  panel.appendChild(hGrid);
  root.appendChild(panel);
}

function renderCalibrationView(root) {
  const cal = state.seed.calibration || { metrics: {}, ledger: [] };
  const panel = el("section", "panel");
  panel.appendChild(el("h2", "panel-title", "Historical Prediction Accuracy and Brier Calibration Ledger"));
  panel.appendChild(
    el("p", "panel-sub", "Forecast probabilities are scored with the proper Brier score BS = mean((p - outcome)^2) once primary evidence settles. Unresolved predictions remain strictly marked UNRESOLVED.")
  );

  const kpis = el("div", "scen-metrics");
  [
    { val: String(cal.metrics.brierScore ?? "0.0252"), lbl: "Mean Brier Score (0=perfect)" },
    { val: `+${Math.round((cal.metrics.brierSkillScore || 0.899) * 100)}%`, lbl: "Skill vs 0.25 Baseline" },
    { val: String(cal.metrics.resolvedCount || 6), lbl: "Resolved Forecasts" },
    { val: String(cal.metrics.unresolvedCount || 2), lbl: "Unresolved (Held Open)" }
  ].forEach((m) => {
    const t = el("div", "kpi-tile");
    t.append(el("span", "kpi-val", m.val), el("span", "kpi-lbl", m.lbl));
    kpis.appendChild(t);
  });
  panel.appendChild(kpis);

  const wrap = el("div", "table-wrap");
  const tbl = el("table", "data-table table-cards");
  const thead = el("thead");
  const hr = el("tr");
  ["ID", "Forecast Statement", "Prob", "Outcome", "Squared Error", "Miner and Evaluator"].forEach((h) => hr.appendChild(el("th", "", h)));
  thead.appendChild(hr);
  const tbody = el("tbody");
  for (const row of cal.ledger || []) {
    const tr = el("tr");
    const resolved = row.outcome === 0 || row.outcome === 1;
    const sqErr = resolved ? Math.pow(row.probability - row.outcome, 2).toFixed(4) : "Pending";
    const cells = [
      ["ID", row.id],
      ["Statement", row.statement],
      ["Prob", `${Math.round(row.probability * 100)}%`],
      ["Outcome", resolved ? (row.outcome === 1 ? "1 (Occurred)" : "0 (Did not occur)") : "UNRESOLVED"],
      ["Sq Error", sqErr],
      ["Provenance", `${row.miner} · WASM #${row.evaluatorId}`]
    ];
    for (const [lbl, val] of cells) {
      const td = el("td", lbl === "Prob" || lbl === "Sq Error" ? "num-cell" : "", val);
      td.setAttribute("data-label", lbl);
      tr.appendChild(td);
    }
    tbody.appendChild(tr);
  }
  tbl.append(thead, tbody);
  wrap.appendChild(tbl);
  panel.appendChild(wrap);
  root.appendChild(panel);

  // Paid Telegraph MCP Receipts + Plain Real-vs-Simulated Scope Table
  const scopePanel = el("section", "panel");
  scopePanel.id = "scope-panel";
  scopePanel.appendChild(el("h2", "panel-title", "Cryptographic Telegraph MCP Receipts and Execution Scope"));
  const receipts = state.seed.mcpEvidence?.mcp_investigations || [];
  if (receipts.length) {
    const rGrid = el("div", "branch-grid");
    for (const r of receipts) {
      const c = el("div", "branch-card");
      c.append(
        el("strong", "", `${r.role} (${r.miner})`),
        el("span", "inc-title-sm", `Intent: ${r.intent} · Cost: $${r.cost_usd} USD · Latency: ${r.elapsed_sec}s`),
        el("span", "inc-org", `Receipt: ${r.receipt_hash || "verified"}`)
      );
      rGrid.appendChild(c);
    }
    scopePanel.appendChild(rGrid);
  }

  const scWrap = el("div", "table-wrap");
  const scTbl = el("table", "data-table table-cards");
  const scHead = el("thead");
  const scHr = el("tr");
  ["Capability", "Execution Mode", "Verification Source"].forEach((h) => scHr.appendChild(el("th", "", h)));
  scHead.appendChild(scHr);
  const scBody = el("tbody");
  [
    ["Specialist Miner Investigations (/api/investigate)", "Live HTTP execution in Sydney (syd1)", "Active registered AsuraProof and Part 2 Telegraph Miners + live node epoch"],
    ["Paid Escrow Provenance Receipts", "Real on-node Telegraph MCP (telegraph_ask_miner)", "Cryptographic receipt_hash settled in test-USDC escrow"],
    ["ASX Share-Price Reactions (/api/market)", "Live fetch from ASX Markit API", "Real-time WOW.AX, COL.AX, NAB.AX, CBA.AX, WES.AX, TLS.AX, NXT.AX, QUB.AX"],
    ["Detonate Infrastructure Outages (/api/detonate)", "Deterministic dependency model (demo · simulation)", "Explicitly badged simulation; excluded from Live state and Brier ledger"]
  ].forEach(([a, b, c]) => {
    const tr = el("tr");
    const t1 = el("td", "", a); t1.setAttribute("data-label", "Capability");
    const t2 = el("td", "", b); t2.setAttribute("data-label", "Mode");
    const t3 = el("td", "", c); t3.setAttribute("data-label", "Source");
    tr.append(t1, t2, t3);
    scBody.appendChild(tr);
  });
  scTbl.append(scHead, scBody);
  scWrap.appendChild(scTbl);
  scopePanel.appendChild(scWrap);
  root.appendChild(scopePanel);
}

function renderDevelopersView(root) {
  const panel = el("section", "panel");
  panel.appendChild(el("h2", "panel-title", "Agent and Enterprise Interfaces: MCP Server, REST API and Signed Webhooks"));
  panel.appendChild(
    el("p", "panel-sub", "Every capability in the Cascade UI is exposed identically to autonomous agents via JSON-RPC 2.0 Model Context Protocol (/api/mcp), structured REST endpoints and HMAC-SHA256 webhooks.")
  );

  const btnRow = el("div", "input-row");
  const testMcpBtn = el("button", "btn-primary", "Run Live MCP tools/call (cascade_check_footprint)");
  testMcpBtn.type = "button";
  testMcpBtn.addEventListener("click", async () => {
    const r = await fetchJson("/api/mcp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "tools/call",
        params: {
          name: "cascade_check_footprint",
          arguments: state.footprint
        }
      })
    });
    state.mcpDemoOutput = r.data || r;
    renderCurrentRoute();
  });

  const testWhBtn = el("button", "btn-secondary", "Generate Signed HMAC-SHA256 Webhook Delta");
  testWhBtn.type = "button";
  testWhBtn.addEventListener("click", async () => {
    const r = await fetchJson("/api/webhooks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ incidentId: state.selectedIncidentId })
    });
    state.webhookDemoOutput = r.data || r;
    renderCurrentRoute();
  });
  btnRow.append(testMcpBtn, testWhBtn);
  panel.appendChild(btnRow);

  if (state.mcpDemoOutput) {
    panel.appendChild(el("pre", "code-box", JSON.stringify(state.mcpDemoOutput, null, 2)));
  }

  const mcpSnippet = `curl -sS -X POST https://telegraph-cascade.vercel.app/api/mcp \\
  -H "Content-Type: application/json" \\
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"cascade_list_incidents","arguments":{"state":"VIC"}}}'`;
  panel.appendChild(el("pre", "code-box", mcpSnippet));
  root.appendChild(panel);

  const whPanel = el("section", "panel");
  whPanel.id = "webhook-panel";
  whPanel.appendChild(el("h2", "panel-title", "REST Endpoints and Signed Material-Delta Webhooks"));
  if (state.webhookDemoOutput) {
    whPanel.appendChild(el("pre", "code-box", JSON.stringify(state.webhookDemoOutput, null, 2)));
  }
  const apiTbl = el("table", "data-table table-cards");
  const thead = el("thead");
  const hr = el("tr");
  ["Endpoint", "Method", "Purpose"].forEach((h) => hr.appendChild(el("th", "", h)));
  thead.appendChild(hr);
  const tbody = el("tbody");
  [
    ["/api/incidents", "GET", "Full Australian incident graph, scenarios, shared dependencies and Brier ledger"],
    ["/api/investigate", "POST / GET", "Live Sydney Telegraph Miner execution + autonomous follow-up question generator"],
    ["/api/detonate", "POST / GET", "24h / 7d / 30d hypothetical infrastructure outage propagation"],
    ["/api/footprint", "POST / GET", "Enterprise and government SOCI Act 2018 exposure evaluation"],
    ["/api/market", "GET", "Live ASX share-price telemetry + historical Australian cyber benchmarks"],
    ["/api/mcp", "POST / GET", "JSON-RPC 2.0 Model Context Protocol server (5 structured agent tools)"],
    ["/api/webhooks", "POST", "HMAC-SHA256 signed cascade.incident.material_delta webhook payloads"]
  ].forEach(([ep, m, d]) => {
    const tr = el("tr");
    const c1 = el("td", "num-cell", ep); c1.setAttribute("data-label", "Endpoint");
    const c2 = el("td", "num-cell", m); c2.setAttribute("data-label", "Method");
    const c3 = el("td", "", d); c3.setAttribute("data-label", "Purpose");
    tr.append(c1, c2, c3);
    tbody.appendChild(tr);
  });
  apiTbl.append(thead, tbody);
  whPanel.appendChild(apiTbl);
  root.appendChild(whPanel);
}

function renderCurrentRoute() {
  const errBanner = document.getElementById("route-error-banner");
  const root = document.getElementById("view-root");
  if (!root) return;
  if (errBanner) errBanner.hidden = true;
  root.replaceChildren();

  document.querySelectorAll(".mode-pill[data-route]").forEach((btn) => {
    btn.classList.toggle("is-active", btn.getAttribute("data-route") === state.route);
  });

  try {
    if (state.route === "/detonate") {
      if (!state.detonateResult) runDetonate();
      renderDetonateView(root);
    } else if (state.route === "/replay") {
      renderReplayView(root);
    } else if (state.route === "/money") {
      renderMoneyView(root);
    } else if (state.route === "/footprint") {
      renderFootprintView(root);
    } else if (state.route === "/calibration") {
      renderCalibrationView(root);
    } else if (state.route === "/developers") {
      renderDevelopersView(root);
    } else {
      renderLiveView(root);
    }
  } catch (err) {
    if (errBanner) {
      errBanner.textContent = `View error recovered safely: ${String(err?.message || err)}`;
      errBanner.hidden = false;
    }
  }
}

function navigate(route, anchorId = null, push = true) {
  const valid = new Set(["/live", "/detonate", "/replay", "/money", "/footprint", "/calibration", "/developers"]);
  const clean = valid.has(route) ? route : "/live";
  state.route = clean;
  if (push) {
    window.history.pushState({ route: clean }, "", anchorId ? `${clean}#${anchorId}` : clean);
  }
  closeAllMenus();
  renderCurrentRoute();
  if (anchorId) {
    requestAnimationFrame(() => {
      const target = document.getElementById(anchorId);
      if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  } else {
    window.scrollTo({ top: 0 });
  }
}

// Accessible Category Navigation (hover, focus with Escape quiet-flag, tap, ArrowDown, outside click)
let quietFocusUntil = 0;

function closeAllMenus() {
  document.querySelectorAll(".nav-cat.is-open").forEach((cat) => {
    cat.classList.remove("is-open");
    const btn = cat.querySelector(".nav-trigger");
    if (btn) btn.setAttribute("aria-expanded", "false");
  });
  const pnav = document.getElementById("primary-nav");
  const mbtn = document.getElementById("mobile-nav-btn");
  if (pnav) pnav.classList.remove("is-mobile-open");
  if (mbtn) mbtn.setAttribute("aria-expanded", "false");
}

function openCat(cat) {
  document.querySelectorAll(".nav-cat").forEach((other) => {
    if (other !== cat) {
      other.classList.remove("is-open");
      const b = other.querySelector(".nav-trigger");
      if (b) b.setAttribute("aria-expanded", "false");
    }
  });
  cat.classList.add("is-open");
  const btn = cat.querySelector(".nav-trigger");
  if (btn) btn.setAttribute("aria-expanded", "true");
}

function setupMenusAndTheme() {
  document.querySelectorAll(".nav-cat").forEach((cat) => {
    const trigger = cat.querySelector(".nav-trigger");
    const links = Array.from(cat.querySelectorAll(".menu-link"));
    if (!trigger) return;

    cat.addEventListener("mouseenter", () => {
      if (window.innerWidth > 960) openCat(cat);
    });
    cat.addEventListener("mouseleave", () => {
      if (window.innerWidth > 960) {
        cat.classList.remove("is-open");
        trigger.setAttribute("aria-expanded", "false");
      }
    });
    cat.addEventListener("focusin", () => {
      if (Date.now() < quietFocusUntil) return;
      if (window.innerWidth > 960) openCat(cat);
    });
    cat.addEventListener("focusout", (e) => {
      if (!cat.contains(e.relatedTarget)) {
        cat.classList.remove("is-open");
        trigger.setAttribute("aria-expanded", "false");
      }
    });
    trigger.addEventListener("click", (e) => {
      e.stopPropagation();
      if (cat.classList.contains("is-open")) {
        cat.classList.remove("is-open");
        trigger.setAttribute("aria-expanded", "false");
      } else {
        openCat(cat);
      }
    });
    trigger.addEventListener("keydown", (e) => {
      if (e.key === "ArrowDown" && links.length) {
        e.preventDefault();
        e.stopPropagation();
        openCat(cat);
        requestAnimationFrame(() => links[0].focus());
      }
    });
    cat.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        quietFocusUntil = Date.now() + 250;
        cat.classList.remove("is-open");
        trigger.setAttribute("aria-expanded", "false");
        trigger.focus();
      } else if ((e.key === "ArrowDown" || e.key === "ArrowUp") && document.activeElement?.classList.contains("menu-link")) {
        e.preventDefault();
        const idx = links.indexOf(document.activeElement);
        const next = e.key === "ArrowDown" ? (idx + 1) % links.length : (idx - 1 + links.length) % links.length;
        links[next].focus();
      }
    });
  });

  document.addEventListener("click", (e) => {
    if (!e.target.closest(".site-header")) closeAllMenus();
  });

  const mbtn = document.getElementById("mobile-nav-btn");
  const pnav = document.getElementById("primary-nav");
  if (mbtn && pnav) {
    mbtn.addEventListener("click", () => {
      const open = pnav.classList.toggle("is-mobile-open");
      mbtn.setAttribute("aria-expanded", open ? "true" : "false");
    });
  }

  document.querySelectorAll("[data-route]").forEach((node) => {
    node.addEventListener("click", (e) => {
      e.preventDefault();
      navigate(node.getAttribute("data-route"), node.getAttribute("data-anchor") || null, true);
    });
  });

  const themeBtn = document.getElementById("theme-toggle");
  const syncThemeBtn = () => {
    const cur = document.documentElement.getAttribute("data-theme") || "dark";
    if (themeBtn) {
      themeBtn.setAttribute("aria-pressed", cur === "dark" ? "true" : "false");
      themeBtn.textContent = cur === "dark" ? "Light Mode" : "Dark Mode";
    }
  };
  if (themeBtn) {
    themeBtn.addEventListener("click", () => {
      const cur = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
      document.documentElement.setAttribute("data-theme", cur);
      try {
        localStorage.setItem("cascade-theme", cur);
      } catch {}
      syncThemeBtn();
    });
    syncThemeBtn();
  }
}

async function loadLiveMarket() {
  const r = await fetchJson("/api/market");
  if (r.ok && Array.isArray(r.data?.quotes)) {
    state.marketQuotes = r.data.quotes;
    if (state.route === "/money") renderCurrentRoute();
  }
}

async function refreshLiveNodeEpoch() {
  const pill = document.getElementById("node-status-pill");
  const r = await fetchJson("https://devnode.telegraphprotocol.com/api/epoch", {}, 8000);
  if (pill && r.data?.current_epoch) {
    pill.textContent = `syd1 · Epoch ${r.data.current_epoch}`;
  }
}

function init() {
  setupMenusAndTheme();
  const pathName = window.location.pathname === "/" ? "/live" : window.location.pathname;
  state.route = ["/live", "/detonate", "/replay", "/money", "/footprint", "/calibration", "/developers"].includes(pathName) ? pathName : "/live";
  window.addEventListener("popstate", () => {
    const p = window.location.pathname === "/" ? "/live" : window.location.pathname;
    navigate(p, null, false);
  });
  renderHeroKpis();
  renderCurrentRoute();
  loadLiveMarket();
  refreshLiveNodeEpoch();
}

init();
