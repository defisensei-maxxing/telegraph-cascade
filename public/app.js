// SPDX-License-Identifier: LicenseRef-zkasuran-SAND-1.0
import {
  $,
  el,
  span,
  div,
  btn,
  icon,
  tool,
  link,
  modal,
  toast,
  request,
  getStorage,
  save,
  source,
  date,
  aud,
  details,
  json,
} from "./ui.js";
import { atlas } from "./atlas.js";
import { renderPage } from "./pages.js";

const seed = window.CASCADE_SEED;
const root = $("#view-root");
const params = new URLSearchParams(location.search);
const route = location.pathname === "/" ? "/live" : location.pathname;
const menu = [
  [
    "Workspace",
    [
      ["Incident map", "/live", "map"],
      ["Signal pulse", "/live#pulse", "radio"],
      ["Signal stream", "/live#stream", "signal"],
      ["Detonate", "/detonate", "bolt"],
      ["Replay", "/replay", "replay"],
    ],
  ],
  [
    "Exposure",
    [
      ["Follow the money", "/money", "money"],
      ["My footprint", "/footprint", "footprint"],
      ["Shared dependencies", "/live#infra", "graph"],
    ],
  ],
  [
    "Reports",
    [
      ["Forecast scores", "/calibration", "pulse"],
      ["Telegraph receipts", "/calibration#scope", "shield"],
    ],
  ],
  [
    "Developers",
    [
      ["Agent console", "/developers", "graph"],
      ["REST & webhooks", "/developers#webhooks", "book"],
    ],
  ],
];
const modeNames = [
  ["Live", "/live", "radio"],
  ["Detonate", "/detonate", "bolt"],
  ["Replay", "/replay", "replay"],
];
let inc,
  scenario = "baseline",
  tab = "Overview",
  filter = "All",
  historyLog = [],
  streamError = false,
  livePulse = null,
  pulseLoading = false,
  pulseError = false;
let currentCheck,
  query = "",
  previousVisit = getStorage("cascade-visit", ""),
  lastRun;
const reports = new Map();
const updateUrl = (id, path = route) => `${path}?id=${id}`;
function closeMenus() {
  for (const b of document.querySelectorAll(".nav-trigger")) b.setAttribute("aria-expanded", "false");
}
function nav() {
  const nav = $("#primary-nav"),
    mobile = $("#mobile-nav-btn");
  mobile.append(icon("menu"));
  mobile.onclick = () => {
    mobile.ariaExpanded = String(nav.classList.toggle("shown"));
    closeMenus();
  };
  let quiet = false;
  for (const [name, items] of menu) {
    const links = items.map(([text, url, mark]) => {
      const a = link(url, icon(mark, 17), text);
      a.setAttribute("role", "menuitem");
      return a;
    });
    function open() {
      closeMenus();
      trigger.ariaExpanded = "true";
    }
    const trigger = btn(
      "nav-trigger",
      name,
      () => {
        if (trigger.ariaExpanded === "true" && mobile.offsetWidth) closeMenus();
        else open();
      },
      name,
      icon("down", 14),
    );
    trigger.setAttribute("aria-haspopup", "menu");
    trigger.ariaExpanded = "false";
    const group = div("nav-cat", trigger, div("nav-menu", links));
    group.lastChild.setAttribute("role", "menu");
    group.lastChild.setAttribute("aria-label", name);
    group.classList.toggle(
      "current",
      items.some(([, url]) => url === route),
    );
    group.onpointerenter = (e) => {
      if (e.pointerType === "mouse" && !mobile.offsetWidth) open();
    };
    group.onpointerleave = (e) => {
      if (e.pointerType === "mouse" && !mobile.offsetWidth) trigger.ariaExpanded = "false";
    };
    group.onfocusin = () => {
      if (!quiet && !mobile.offsetWidth) open();
    };
    group.onfocusout = (e) => {
      if (!group.contains(e.relatedTarget)) trigger.ariaExpanded = "false";
    };
    group.onkeydown = (e) => {
      if (e.key === "Escape") {
        closeMenus();
        quiet = true;
        trigger.focus();
        quiet = false;
        e.stopPropagation();
      }
      if (["ArrowDown", "ArrowUp"].includes(e.key)) {
        e.preventDefault();
        open();
        const i = links.indexOf(document.activeElement);
        links[
          i < 0
            ? e.key === "ArrowDown"
              ? 0
              : links.length - 1
            : (i + (e.key === "ArrowDown" ? 1 : -1) + links.length) % links.length
        ].focus();
      }
    };
    nav.append(group);
  }
  const close = () => {
    nav.classList.remove("shown");
    mobile.ariaExpanded = "false";
    closeMenus();
  };
  document.addEventListener("click", (e) => {
    if (!e.target.closest("nav,#mobile-nav-btn") || e.target.closest("a")) close();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") close();
  });
  $("#profile").prepend(icon("footprint", 19));
  const theme = $("#theme-toggle");
  const sync = () => {
    const dark = document.documentElement.dataset.theme === "dark";
    theme.ariaPressed = String(dark);
    theme.replaceChildren(icon(dark ? "sun" : "moon", 20));
  };
  theme.onclick = () => {
    const t = theme.ariaPressed === "true" ? "light" : "dark";
    document.documentElement.dataset.theme = t;
    try {
      localStorage.setItem("cascade-theme", t);
    } catch {}
    sync();
  };
  sync();
  $("dialog").onclick = (e) => {
    if (e.target === $("dialog") && e.clientX < $("dialog").getBoundingClientRect().left) $("dialog").close();
  };
  $("dialog").onclose = () => $("#popup").replaceChildren();
}

function modes() {
  return div(
    "modes",
    modeNames.map(([name, url, mark]) => {
      const a = link(updateUrl(inc.id, url), icon(mark, 16), name);
      if (route === url) a.setAttribute("aria-current", "page");
      return a;
    }),
  );
}
function organisation(item) {
  return span("org-icon " + item.icon, icon(item.icon, 21));
}
function badge(text, cls = "") {
  return span(`badge ${cls}`, text);
}
function popupSources(sources) {
  return div("sources", sources.map(source));
}
function openBranch(b) {
  const sc = inc.scenarios[scenario];
  modal(
    b.category,
    div("row", badge(`Order ${b.order}`), badge(b.epistemic, b.invalidation ? "amber" : "teal")),
    el("h3", "", b.question),
    el("p", "", b.headline),
    b.hubs.length
      ? el(
          "p",
          "muted",
          `Regional context: ${b.hubs.map((h) => seed.hubs[h].state).join(", ")}. Lines group impacts and do not imply a route.`,
        )
      : null,
    el("h3", "", "Evidence"),
    popupSources([
      b.source,
      ...(b.regionalSource && b.regionalSource.key !== b.source.key ? [b.regionalSource] : []),
    ]),
    b.invalidation
      ? div(
          "item",
          el("strong", "", `Planning horizon · ${b.horizon}`),
          el("p", "", b.invalidation),
          el("small", "", "Event probability unknown. No calibrated estimate for this branch."),
        )
      : null,
    div(
      "item",
      el("strong", "", `${sc.days}-day simulation`),
      el("p", "", sc.assumption),
      el("p", "muted", sc.invalidation),
    ),
    btn(
      "btn primary",
      "Inspect Telegraph signals",
      () => openStream(),
      icon("signal"),
      "Inspect Telegraph signals",
    ),
  );
}
function hubDetails(hub, paths) {
  modal(
    hub.name,
    el("p", "muted", hub.role),
    el("h3", "", inc.organisation),
    paths.length
      ? paths.map((b) =>
          btn(
            "item action",
            b.category,
            () => openBranch(b),
            span("", b.category, el("small", "", b.headline)),
            icon("right"),
          ),
        )
      : el(
          "p",
          "",
          inc.focus === hub.id
            ? "Map focus for this case. The origin of the incident is unknown."
            : "No local effect identified in the selected record.",
        ),
    el("h3", "", "Published regional reports"),
    seed.incidents
      .filter((i) => i.affectedStates.includes(hub.state))
      .map((i) => link(updateUrl(i.id, "/live"), i.organisation, icon("arrow"))),
    el("small", "", "National notices without state details are shown separately in the incident list."),
  );
}
function shared() {
  modal(
    "Shared dependencies",
    el("p", "muted", "A shared provider is a reason to check exposure. It is not evidence of a common attack."),
    seed.sharedInfrastructure.map((d) =>
      div("item", el("strong", "", d.name), el("p", "", d.category), source(d.source)),
    ),
    link("/footprint", "Check my footprint", icon("arrow")),
  );
}
function formatPulseTime(iso) {
  if (!iso) return "";
  try {
    return new Date(iso).toLocaleTimeString("en-AU", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
  } catch {
    return "";
  }
}
function pulseBar() {
  const status = pulseLoading
    ? ["Syncing", ""]
    : livePulse?.status === "live"
      ? ["Live", "teal"]
      : livePulse?.status === "degraded"
        ? ["Partial", "amber"]
        : pulseError
          ? ["Offline", "amber"]
          : ["Connecting", ""];
  const wow = livePulse?.markets?.quotes?.find((q) => q.code === "WOW");
  const meta = livePulse
    ? div(
        "pulse-bar-meta",
        span("mono", `KEV ${livePulse.summary.kevTotalCount.toLocaleString("en-AU")}`),
        wow?.priceAud != null
          ? span("mono", `WOW $${wow.priceAud.toFixed(2)}`)
          : span("mono", `ASX ${livePulse.summary.asxLiveQuotes}/5`),
        span(
          "mono",
          livePulse.summary.telegraphEpoch
            ? `Epoch ${livePulse.summary.telegraphEpoch}`
            : `Miners ${livePulse.summary.activeMiners}/4`,
        ),
        span("mono pulse-time", formatPulseTime(livePulse.fetchedAt)),
      )
    : div(
        "pulse-bar-meta",
        span(
          "muted",
          pulseError
            ? "Live telemetry unavailable. Open to retry."
            : "Syncing CISA KEV, ASX quotes and Telegraph telemetry…",
        ),
      );
  const card = btn(
    "pulse-bar",
    "Open Autonomous Signal Pulse",
    openPulse,
    div(
      "pulse-bar-top",
      span("pulse-title", span(livePulse?.status === "live" ? "dot pulse-dot" : "dot"), "Autonomous Signal Pulse"),
      badge(status[0], status[1]),
    ),
    meta,
  );
  card.id = "pulse-bar";
  return card;
}
function syncPulseBar() {
  const existing = $("#pulse-bar");
  if (existing) existing.replaceWith(pulseBar());
}
function openPulse() {
  const refreshBtn = btn(
    "btn outline",
    pulseLoading ? "Refreshing telemetry" : "Refresh",
    () => loadPulse(true),
    icon("refresh", 15),
    pulseLoading ? "Refreshing…" : "Refresh",
  );
  refreshBtn.disabled = pulseLoading;
  const kids = [
    div(
      "row",
      span(
        "pulse-title",
        badge(
          livePulse?.status === "live"
            ? `Live · ${livePulse.summary.liveChannels}/${livePulse.summary.totalChannels} feeds`
            : livePulse?.status === "degraded"
              ? `Partial · ${livePulse.summary.liveChannels}/${livePulse.summary.totalChannels} feeds`
              : pulseError
                ? "Unavailable"
                : "Syncing",
          livePulse?.status === "live" ? "teal" : "amber",
        ),
        livePulse?.fetchedAt ? el("small", "mono", formatPulseTime(livePulse.fetchedAt)) : null,
      ),
      refreshBtn,
    ),
    el(
      "p",
      "muted",
      "Live telemetry from CISA KEV, ASX Markit quotes and the Telegraph devnode. Edge-cached for 5 minutes and exposed via MCP tool cascade_live_pulse.",
    ),
  ];

  if (pulseError && !livePulse) {
    kids.push(el("p", "notice", "Telemetry feed did not respond. Select Refresh to try again."));
  } else if (!livePulse) {
    kids.push(el("p", "notice", "Pulling CISA KEV, ASX tickers and Telegraph miner health…"));
  } else {
    const t = livePulse.telegraph;
    kids.push(
      el("h3", "", "Telegraph protocol & miners"),
      div(
        "pulse-grid",
        div("item", el("small", "", "Current epoch"), span("big mono", t.epoch != null ? `#${t.epoch}` : "N/A")),
        div("item", el("small", "", "Active miners"), span("big mono", `${t.activeMiners}/${t.totalMiners}`)),
        div("item", el("small", "", "Next epoch"), span("mono", t.timeUntilNextEpoch || "Unavailable")),
      ),
      ...t.miners.map((m) =>
        div(
          "item",
          div(
            "row",
            el("strong", "", `${m.slug} (#${m.registrationId})`),
            badge(m.status, m.status === "active" ? "teal" : "amber"),
          ),
          div("row", el("small", "", m.role), el("small", "mono", `${m.latencyMs} ms`)),
        ),
      ),
      el("h3", "", "Core ASX cascade tickers"),
      ...livePulse.markets.quotes.map((q) =>
        div(
          "item",
          div(
            "row",
            el("strong", "", `${q.ticker} · ${q.name}`),
            span(
              "mono",
              q.priceAud != null ? `$${q.priceAud.toFixed(2)} AUD` : "N/A",
            ),
          ),
          div(
            "row",
            el("small", "", q.sector),
            span(
              "pulse-title",
              span(
                q.changePct >= 0 ? "mono teal" : "mono High",
                `${q.changePct >= 0 ? "+" : ""}${Number(q.changePct).toFixed(2)}%`,
              ),
              badge(q.source === "live-asx-markit" ? "ASX" : "Snapshot", q.source === "live-asx-markit" ? "teal" : "amber"),
            ),
          ),
        ),
      ),
      el("h3", "", `CISA KEV advisories · ${livePulse.kev.totalCount.toLocaleString("en-AU")} total`),
      el(
        "small",
        "",
        `Catalog ${livePulse.kev.catalogVersion || "latest"} · ${livePulse.kev.source === "live-cisa-kev" ? "Live CISA feed" : "Fallback snapshot"}`,
      ),
      ...livePulse.kev.items.map((v) =>
        div(
          "item",
          div("row", link(v.url, v.cveId, icon("upRight", 14)), badge(v.sociRelevance, "teal")),
          el("strong", "", `${v.vendor} ${v.product}`),
          el("p", "", v.name),
          el("small", "mono", `Added ${v.dateAdded} · Due ${v.dueDate}`),
        ),
      ),
      link("/developers", "Run cascade_live_pulse in Agent console", icon("arrow")),
    );
  }
  modal("Autonomous Signal Pulse", div("pulse-content", ...kids));
}
async function loadPulse(force = false) {
  if (pulseLoading) return;
  pulseLoading = true;
  syncPulseBar();
  if ($("dialog").open && $(".pulse-content")) openPulse();
  try {
    const url = force ? `/api/live-feed?refresh=${Date.now()}` : "/api/live-feed";
    const data = await request(url, null, 12000);
    if (!data?.kev || !data?.markets || !data?.telegraph) throw Error("Invalid live feed");
    livePulse = data;
    pulseError = false;
  } catch {
    pulseError = true;
  } finally {
    pulseLoading = false;
    syncPulseBar();
    if ($("dialog").open && $(".pulse-content")) openPulse();
  }
}
function openStream() {
  const receipts = seed.mcpEvidence.mcp_investigations.filter((r) => r.incident_id === inc.id);
  const latest = reports.get(inc.id);
  const log = historyLog.filter((x) => x.incidentId === inc.id);
  const body = div(
    "stream-content",
    el(
      "p",
      "muted",
      "Telegraph responses provide context. A market quote or a reachable website cannot confirm an incident.",
    ),
    lastRun
      ? el("small", "", `Monitor last ran ${new Date(lastRun).toLocaleString("en-AU")} · local time`)
      : null,
    checkButton(),
    latest ? report(latest) : null,
    streamError ? el("p", "notice", "Signal history unavailable. Showing published notices.") : null,
    ...log
      .slice(0, 10)
      .map((r) =>
        details(
          `${date(r.at)} · ${r.summary}`,
          r.previous && el("p", "muted", "Previously: " + r.previous),
          report(r),
        ),
      ),
    el("h3", "", "Published updates"),
    ...inc.replaySteps
      .slice()
      .reverse()
      .map((s) => div("item", el("strong", "", s.delta), el("p", "", s.known), source(s.source))),
    el("h3", "", `Recorded requests · ${receipts.length}`),
    ...receipts.map((r) => details(r.role, json(r))),
    link("/calibration#scope", "View all receipts", icon("arrow")),
  );
  modal(`${inc.organisation} signals`, body);
}
function report(r) {
  if (r.error) return el("p", "notice", r.error);
  return div(
    "item",
    badge(r.evaluation.result, r.evaluation.match ? "teal" : "amber"),
    el("h3", "", r.question),
    el("p", "", r.summary),
    el(
      "small",
      "",
      `${r.provenance.minerSlug} · #${r.provenance.minerRegistrationId} · ${r.provenance.latencyMs} ms`,
    ),
    el("p", "muted", r.evaluation.note),
    r.source && source(r.source),
    details("Answer and verification", json(r)),
    r.followUp
      ? details(
          "Automatic follow-up",
          el("p", "", r.followUp.question),
          el("p", "", r.followUp.summary),
          json(r.followUp),
        )
      : null,
  );
}
function checkButton() {
  const action = btn(
    "btn primary",
    currentCheck ? "Checking Telegraph" : "Check on Telegraph",
    async () => {
      if (currentCheck) return;
      const id = inc.id;
      currentCheck = id;
      openStream();
      try {
        const data = await request("/api/investigate", { incidentId: id, follow: true }, 36000);
        if (data.incidentId !== id || !data.evaluation || !data.provenance) throw Error();
        reports.set(id, data);
      } catch {
        reports.set(id, { error: "No usable response. Try the check again or review the source notices." });
      } finally {
        currentCheck = null;
        if ($("dialog").open && $(".stream-content")) openStream();
        else toast("Telegraph check finished. See Signal stream.");
      }
    },
    icon(currentCheck ? "refresh" : "radio"),
    currentCheck ? "Checking Telegraph…" : "Check on Telegraph",
    icon("arrow", 16),
  );
  action.disabled = !!currentCheck;
  return action;
}
function ticker() {
  const foot = $("#ticker");
  if (route === "/replay") {
    foot.replaceChildren(
      span("muted", icon("replay"), "Replay · Only notices up to the selected date are shown."),
    );
    return;
  }
  const newItems = historyLog.filter((x) => x.incidentId === inc.id && x.evaluation.match);
  const latest = newItems
    .filter((x) => x.source.at >= inc.updatedAt)
    .sort((a, b) => b.source.at.localeCompare(a.source.at))[0];
  const label = latest
    ? `${inc.organisation} · ${latest.summary}${latest.followUp?.evaluation.match ? " · " + latest.followUp.summary : ""}`
    : inc.whatChanged.deltaSummary;
  const updated = latest?.source.at || inc.updatedAt;
  foot.replaceChildren(
    btn(
      "signal-trigger",
      "Signal stream",
      openStream,
      icon("pulse", 21),
      "Signal stream",
      previousVisit && newItems.some((x) => x.at > previousVisit) ? badge("New", "teal") : null,
    ),
    btn(
      "ticker-line",
      "Read latest update",
      openStream,
      el("time", "mono", date(updated)),
      span("", label),
      icon("right", 16),
    ),
    link("/calibration#scope", icon("shield", 17), `${seed.mcpEvidence.mcp_investigations.length} receipts`),
  );
}
async function loadStream() {
  try {
    const data = await request("/api/signals", null, 14000);
    if (
      !Array.isArray(data.events) ||
      !data.events.every(
        (r) =>
          typeof r?.at === "string" &&
          typeof r.summary === "string" &&
          r.evaluation &&
          r.provenance &&
          typeof r.source?.at === "string" &&
          /^https:\/\//.test(r.source.url),
      )
    )
      throw Error();
    const initial = !lastRun;
    historyLog = data.events;
    streamError = false;
    lastRun = data.lastRun;
    const regional = data.regionalCase;
    if (
      regional?.id === seed.incidents[0].id &&
      regional.regionalUpdate?.version &&
      regional.regionalUpdate.version !== seed.incidents[0].regionalUpdate?.version &&
      regional.branches?.length === 3 &&
      regional.sources.every((s) => s.url.startsWith("https://www.woolworthsgroup.com.au/"))
    ) {
      seed.incidents[0] = regional;
      if (route === "/live" && inc.id === regional.id) {
        inc = regional;
        drawList();
        center();
        inspector();
      }
    }
    if (route === "/calibration" && data.calibration?.ledger?.length > seed.calibration.ledger.length) {
      seed.calibration = data.calibration;
      root.replaceChildren();
      renderPage({ root, seed, inc, route });
    }
    if (
      initial &&
      $(".stream-content") &&
      $("dialog").open &&
      !$(".stream-content details[open]") &&
      !currentCheck
    )
      openStream();
    if (data.epoch && Number.isInteger(data.epoch) && $("#connection")) {
      $("#connection").replaceChildren(span("dot"), "Telegraph", span("mono", `Epoch ${data.epoch}`));
    }
  } catch {
    streamError = true;
    if ($("#connection")) $("#connection").textContent = "Monitor unavailable · Saved notices";
  }
  ticker();
}

function pick(item) {
  if (inc === item) {
    document.body.classList.remove("choosing");
    return;
  }
  inc = item;
  tab = "Overview";
  scenario = "baseline";
  history.replaceState(null, "", updateUrl(inc.id));
  $("dialog").close();
  document.body.classList.remove("choosing");
  for (const b of document.querySelectorAll(".case")) b.ariaPressed = String(b.dataset.id === item.id);
  center();
  inspector();
  ticker();
  updateLinks();
}
function updateLinks() {
  for (const a of document.querySelectorAll(".nav-menu a,#profile")) {
    const url = new URL(a.href);
    url.searchParams.set("id", inc.id);
    a.href = url;
  }
}
function drawList() {
  const list = $(".incident-list");
  const items = seed.incidents.filter(
    (item) =>
      [item.organisation, item.title, item.sector, item.status, item.asxTicker, ...item.affectedStates]
        .join(" ")
        .toLowerCase()
        .includes(query.toLowerCase().trim()) &&
      (filter === "All" || filter === item.severity),
  );
  $(".count").textContent = items.length;
  list.replaceChildren(
    ...items.map((item) => {
      const b = btn(
        "case",
        `${item.organisation}: ${item.title}, ${item.severity} priority`,
        () => pick(item),
        organisation(item),
        span(
          "case-copy",
          el("strong", "", item.organisation),
          span("case-sub", item.title),
          span(
            "case-meta",
            span("status " + item.status, el("i"), item.status),
            el("time", "", date(item.updatedAt)),
          ),
        ),
        span(`bars ${item.severity}`, el("i"), el("i"), el("i")),
      );
      b.title = `${item.severity} monitoring priority`;
      b.dataset.id = item.id;
      b.ariaPressed = String(inc.id === item.id);
      return b;
    }),
  );
  if (!items.length)
    list.append(
      div(
        "notice",
        "No incidents match.",
        btn("btn outline", "Reset filters", () => {
          query = "";
          filter = "All";
          $(".search input").value = "";
          $(".filter").ariaPressed = "false";
          drawList();
        }),
      ),
    );
}
function sidebar() {
  const input = el("input");
  input.type = "search";
  input.placeholder = "Search incidents";
  input.setAttribute("aria-label", "Search incidents");
  input.maxLength = 70;
  input.oninput = () => {
    query = input.value;
    drawList();
  };
  const filters = tool("filter", "Filter by priority", () =>
    modal(
      "Monitoring priority",
      el(
        "p",
        "muted",
        "Desk priority reflects operational impact and follow-up needs. It is not an official rating.",
      ),
      ["All", "High", "Medium", "Low"].map((name) =>
        btn(
          "item action",
          name,
          () => {
            filter = name;
            filters.ariaPressed = String(filter !== "All");
            drawList();
            $("dialog").close();
          },
          name,
          filter === name ? icon("check") : null,
        ),
      ),
    ),
  );
  filters.classList.add("filter");
  const conn = div("connection", icon("layers"), "Telegraph", span("mono", "Snapshot"));
  conn.id = "connection";
  const list = div("incident-list");
  list.setAttribute("aria-label", "Tracked incidents");
  list.setAttribute("role", "group");
  return el(
    "aside",
    "sidebar",
    div(
      "side-head",
      el("h2", "", "Incidents"),
      span("count mono", seed.incidents.length),
      filters,
      btn("mobile square", "Close incidents", () => document.body.classList.remove("choosing"), icon("x")),
    ),
    el("label", "search", icon("search", 17), input, el("kbd", "", "/")),
    list,
    conn,
  );
}
function center() {
  const stage = atlas({
    hubs: seed.hubs,
    focus: inc.focus,
    branches: inc.branches,
    select: openBranch,
    onHub: hubDetails,
  });
  stage.prepend(
    div("map-heading", el("h1", "", "Impact map"), span("map-region", icon("pin", 14), "Australia")),
    modes(),
  );
  $(".center").replaceChildren(
    btn(
      "mobile chooser",
      "Choose an incident",
      () => document.body.classList.add("choosing"),
      icon("layers"),
      inc.organisation,
      icon("down", 16),
    ),
    stage,
  );
}
function projection() {
  const sc = inc.scenarios[scenario];
  const segment = div(
    "segment",
    Object.entries({ best: "Best case", baseline: "Baseline", worst: "Worst case" }).map(([k, name]) => {
      const b = btn("scen-btn", name, () => {
        scenario = k;
        const next = projection();
        segment.style.setProperty("--index", ["best", "baseline", "worst"].indexOf(k));
        for (const button of segment.children) button.ariaPressed = String(button === b);
        $(".outlook").replaceWith(next.querySelector(".outlook"));
        $(".projection .text-btn").replaceWith(next.querySelector(".text-btn"));
        $(".map-stage").dataset.case = k;
      });
      b.ariaPressed = String(k === scenario);
      return b;
    }),
  );
  segment.style.setProperty("--index", ["best", "baseline", "worst"].indexOf(scenario));
  const info = () =>
    modal(
      "Scenario assumptions",
      badge("Simulation", "amber"),
      el("p", "", sc.assumption),
      el("p", "", sc.invalidation),
      el(
        "small",
        "",
        "These planning windows are assumptions. The probabilities of the scenarios are unknown. Published observations stay fixed.",
      ),
      el("h3", "", "Watch in this scenario"),
      ...inc.branches
        .filter((b) => sc.watch.includes(b.id))
        .map((b) => btn("item action", b.category, () => openBranch(b), b.category, icon("right"))),
      popupSources([sc.source]),
    );
  return div(
    "projection",
    div(
      "row",
      el("h3", "", "Scenario outlook"),
      btn("text-btn", "Scenario assumptions", info, "Simulation", icon("info", 14)),
    ),
    segment,
    btn(
      "outlook",
      "Inspect projection",
      info,
      span(
        "",
        el("small", "", sc.revenueExposedAudM == null ? "Paths to watch" : "Channel exposure"),
        span(
          "big",
          sc.revenueExposedAudM == null ? sc.watch.length : aud(sc.revenueExposedAudM),
          sc.revenueExposedAudM == null ? null : span("unit", " AUD"),
        ),
      ),
      span(
        "",
        el("small", "", "Time horizon"),
        span("big", sc.days, span("unit", sc.days === 1 ? " day" : " days")),
      ),
      icon("right", 16),
    ),
  );
}
function inspector() {
  const right = $(".inspector");
  const share = tool("share", "Share incident", async () => {
    const url = location.origin + updateUrl(inc.id, "/live");
    try {
      await navigator.clipboard.writeText(url);
      toast("Incident link copied");
    } catch {
      modal("Share incident", link(url, url));
    }
  });
  const head = div(
    "case-head",
    div("row", span("eyebrow", "Incident brief"), share),
    el("h2", "", inc.organisation),
    div(
      "brief-meta",
      badge(inc.severity + " priority", inc.severity),
      span("status " + inc.status, el("i"), inc.status),
      span("date", date(inc.updatedAt)),
    ),
  );
  const body = div("brief-body");
  const tabs = div(
    "tabs",
    ["Overview", "Services", "Evidence"].map((name) => {
      const b = btn("", name, () => {
        tab = name;
        inspector();
        $(".tabs [aria-pressed=true]").focus({ preventScroll: true });
      });
      b.ariaPressed = String(tab === name);
      return b;
    }),
  );
  if (tab === "Overview") {
    body.append(
      el("p", "summary", inc.summary),
      div(
        "row",
        el("h3", "", "Impact chain"),
        btn("text-btn", "All dependencies", shared, "Dependencies", icon("upRight", 14)),
      ),
      div(
        "chain",
        inc.branches.map((b) => {
          const line = btn(
            `branch order-${b.order}`,
            b.category,
            () => openBranch(b),
            span("step mono", `0${b.order}`),
            span(
              "",
              el("strong", "", b.category),
              el(
                "small",
                "",
                `${b.epistemic} · ${b.hubs.length ? b.hubs.map((k) => seed.hubs[k].state).join(" / ") : b.horizon.length === 10 ? date(b.horizon) : b.horizon}`,
              ),
            ),
            icon("right", 16),
          );
          const light = (on) => {
            $(".map-stage").dataset.highlight = on ? b.order : "";
          };
          line.onmouseenter = line.onfocus = () => light(true);
          line.onmouseleave = line.onblur = () => light(false);
          return line;
        }),
      ),
      projection(),
      pulseBar(),
    );
  } else if (tab === "Services") {
    body.append(
      el("h3", "", "Reported service status"),
      ...inc.servicesAffected.map(([name, status, key]) =>
        div(
          "item",
          div("row", el("strong", "", name), badge(status)),
          source(inc.sources.find((s) => s.key === key)),
        ),
      ),
      el("h3", "", "Open questions"),
      ...inc.unknowns.map((u) => el("p", "muted", u)),
      link("/footprint", "Check exposure", icon("arrow")),
    );
  } else {
    body.append(
      el("h3", "", "Public notices"),
      el("p", "muted", "The brief summarises published statements. Open a notice to check its wording."),
      popupSources([...inc.sources].reverse()),
      checkButton(),
      link("/calibration#scope", "Recorded Telegraph requests", icon("arrow")),
    );
  }
  right.replaceChildren(
    head,
    tabs,
    body,
    div(
      "brief-actions",
      btn(
        "btn primary",
        "View investigation",
        () =>
          modal(
            inc.organisation,
            badge(inc.status, "teal"),
            el("h3", "", inc.title),
            el("p", "", inc.summary),
            el("h3", "", "Latest change"),
            el("p", "", inc.whatChanged.deltaSummary),
            source(inc.whatChanged.source),
            el("h3", "", "Open questions"),
            ...inc.unknowns.map((q) => el("p", "muted", q)),
            el("h3", "", "Financial context"),
            el("p", "", inc.money),
            link(updateUrl(inc.id, "/money"), "Follow the money", icon("arrow")),
            checkButton(),
            link(updateUrl(inc.id, "/replay"), "Replay this incident", icon("replay")),
          ),
        icon("graph", 17),
        "View investigation",
        icon("arrow", 17),
      ),
    ),
  );
}
function init() {
  nav();
  if (
    !seed?.incidents?.length ||
    !seed.incidents.every(
      (x) => x?.sources?.length && x.branches?.length && x.scenarios?.baseline && x.replaySteps?.length,
    )
  )
    throw Error("Invalid snapshot");
  inc = seed.incidents.find((i) => i.id === params.get("id")) || seed.incidents[0];
  if (params.has("id") && params.get("id") !== inc.id) toast("Incident not found. Showing the first case.");
  if (route === "/live") {
    root.className = "desk";
    root.replaceChildren(sidebar(), div("center"), el("section", "inspector"));
    drawList();
    center();
    inspector();
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") document.body.classList.remove("choosing");
      if (e.key === "/" && !$("dialog").open && e.target.tagName !== "INPUT") {
        e.preventDefault();
        document.body.classList.add("choosing");
        $(".search input").focus();
      }
    });
    const anchor = () => {
      if (location.hash.startsWith("#stream")) openStream();
      if (location.hash.startsWith("#pulse")) openPulse();
      if (location.hash.startsWith("#infra")) shared();
    };
    window.addEventListener("hashchange", anchor);
    anchor();
    $("dialog").addEventListener("close", () => {
      if (location.hash) history.replaceState(null, "", location.pathname + location.search);
    });
  } else {
    root.className = "page";
    root.replaceChildren();
    renderPage({ root, seed, inc, route, modes: modes(), openBranch, hubDetails });
  }
  updateLinks();
  ticker();
  if (route === "/replay") {
    request("/api/signals", null, 14000)
      .then((data) => {
        const fresh = data.regionalCase;
        if (
          fresh?.id === inc.id &&
          fresh.replaySteps.length > inc.replaySteps.length &&
          fresh.replaySteps.every((x) => x.source.url.startsWith("https://www.woolworthsgroup.com.au/"))
        ) {
          inc.replaySteps.splice(0, inc.replaySteps.length, ...fresh.replaySteps);
          if (Array.isArray(data.calibration?.ledger)) seed.calibration = data.calibration;
          $("input[type=range]").max = inc.replaySteps.length - 1;
        }
      })
      .catch(() => toast("Replay is using the saved timeline."));
  } else {
    loadStream();
    if (route === "/live") loadPulse();
    setInterval(() => {
      if (!document.hidden) {
        loadStream();
        if (route === "/live") loadPulse();
      }
    }, 300000);
    window.addEventListener("pagehide", () => save("cascade-visit", new Date().toISOString()));
  }
}
try {
  init();
} catch (e) {
  root.className = "page";
  root.replaceChildren(
    el("h1", "", "Desk unavailable"),
    el("p", "notice", "The incident snapshot could not be opened."),
    btn("btn outline", "Reload desk", () => location.reload()),
  );
  console.error(e);
}
