// SPDX-License-Identifier: LicenseRef-zkasuran-SAND-1.0
import {
  el,
  span,
  div,
  icon,
  btn,
  link,
  request,
  getStorage,
  save,
  source,
  date,
  aud,
  pct,
  details,
  json,
} from "./ui.js";
import { atlas } from "./atlas.js";

const title = (text, copy, extra) =>
  div("page-title", div("", el("h1", "", text), el("p", "muted", copy)), extra);
const panel = (...items) => el("section", "panel", ...items);
const stat = (label, val) => span("", el("small", "", label), span("big", val));
const tag = (copy, cls = "teal") => span("badge " + cls, copy);
const option = (list, selected, label, choose) => {
  const select = el(
    "select",
    "",
    list.map(([id, text]) => {
      const o = el("option", "", text);
      o.value = id;
      return o;
    }),
  );
  select.value = selected;
  select.ariaLabel = label;
  select.onchange = () => choose(select.value);
  return select;
};
const pickCase = ({ seed, inc, route }) =>
  option(
    seed.incidents.map((i) => [i.id, i.organisation]),
    inc.id,
    "Select incident",
    (id) => location.assign(`${route}?id=${id}`),
  );
function table(headers, rows) {
  return div(
    "table-wrap",
    el(
      "table",
      "",
      el(
        "thead",
        "",
        el(
          "tr",
          "",
          headers.map((t) => el("th", "", t)),
        ),
      ),
      el(
        "tbody",
        "",
        rows.map((row) =>
          el(
            "tr",
            "",
            row.map((x, i) => {
              const td = el("td", "", x);
              td.dataset.label = headers[i];
              return td;
            }),
          ),
        ),
      ),
    ),
  );
}

function detonate({ root, seed, modes, hubDetails }) {
  const result = div("stack"),
    target = option(
      seed.detonateTargets.map((t) => [t.id, t.shortName]),
      seed.detonateTargets[0].id,
      "Infrastructure target",
      run,
    );
  const custom = el("input");
  custom.type = "text";
  custom.placeholder = "Optional organisation";
  custom.maxLength = 80;
  custom.ariaLabel = "Custom organisation";
  let hours = 168,
    seq = 0;
  const buttons = [
    [24, "24 hours"],
    [168, "7 days"],
    [720, "30 days"],
  ].map(([n, text]) =>
    btn("btn outline", text, () => {
      hours = n;
      run();
    }),
  );
  const controls = panel(
    div("row", el("h2", "", "Disruption"), tag("Simulation", "amber")),
    el("strong", "", "Infrastructure"),
    target,
    custom,
    el("strong", "", "Outage duration"),
    div("controls", buttons),
    btn("btn primary", "Run simulation", run, icon("bolt"), "Run simulation", icon("arrow")),
    el("small", "", "Model inputs are illustrative. A simulation never changes the incident history."),
  );
  root.append(
    title("Detonate", "Model a hypothetical disruption across Australian services.", modes),
    div("split", controls, result),
  );
  async function run() {
    const runId = ++seq;
    buttons.forEach((b, i) => (b.ariaPressed = String([24, 168, 720][i] === hours)));
    result.setAttribute("aria-busy", "true");
    try {
      const { result: r } = await request("/api/detonate", {
        targetId: target.value,
        durationHours: hours,
        customOrg: custom.value.trim(),
      });
      if (seq !== runId) return;
      if (
        !r?.simulation ||
        r.targetId !== target.value ||
        r.durationHours !== hours ||
        !Array.isArray(r.branches)
      )
        throw Error();
      const branches = r.branches.map((b) => ({
        ...b,
        category: b.targetOrg,
        hubs: b.hubs,
        headline: b.mechanism,
      }));
      const stack = div("stack");
      const show = (b) => {
        const detail = stack.children[b.order - 1];
        if (map.classList.contains("expanded")) map.querySelector('[aria-label="Exit full map"]').click();
        detail.open = true;
        detail.scrollIntoView({ block: "nearest" });
      };
      const map = atlas({
        hubs: seed.hubs,
        focus: r.epicentre,
        branches,
        sim: true,
        select: show,
        onHub: (h, bs) => (bs.length ? show(bs[0]) : hubDetails(h, [])),
      });
      for (const b of branches)
        stack.append(
          details(
            `0${b.order}   ${b.targetOrg}`,
            el("p", "", b.headline),
            el("strong", "", aud(b.projectedExposureAudM) + " AUD · simulated"),
          ),
        );
      result.replaceChildren(
        panel(
          div("row", el("h2", "", r.title), tag("Simulation", "amber")),
          div(
            "statline",
            stat("Modelled exposure", aud(r.projectedTotalExposureAudM)),
            stat("Duration", r.durationLabel),
            stat("Model hub", r.epicentre),
          ),
          el("small", "", r.basis),
          map,
          stack,
        ),
      );
    } catch {
      if (seq === runId)
        result.replaceChildren(el("p", "notice", "Simulation unavailable. Run the simulation again."));
    } finally {
      if (seq === runId) result.removeAttribute("aria-busy");
    }
  }
  run();
}
function replayPage(ctx) {
  const { inc, root, modes } = ctx;
  const steps = inc.replaySteps,
    slider = el("input"),
    timeline = div("timeline"),
    evidence = div("stack");
  let index = 0,
    timer;
  slider.type = "range";
  slider.min = 0;
  slider.max = steps.length - 1;
  slider.step = 1;
  slider.ariaLabel = "Replay checkpoint";
  function stop() {
    clearInterval(timer);
    timer = null;
    play.replaceChildren(icon("play", 14), "Play");
    play.ariaLabel = "Play replay";
  }
  const play = btn(
    "btn primary",
    "Play replay",
    () => {
      if (timer) return stop();
      if (index === steps.length - 1) refresh(0);
      play.replaceChildren(icon("pause", 14), "Pause");
      play.ariaLabel = "Pause replay";
      timer = setInterval(() => {
        refresh(index + 1);
        if (index === steps.length - 1) stop();
      }, 3100);
    },
    icon("play", 14),
    "Play",
  );
  const prev = btn("btn outline", "Previous", () => {
    stop();
    refresh(index - 1);
  });
  const next = btn("btn outline", "Next", () => {
    stop();
    refresh(index + 1);
  });
  slider.oninput = () => {
    stop();
    refresh(+slider.value);
  };
  root.append(
    title("Incident replay", "Step through public notices in publication order.", modes),
    div(
      "split replay-layout",
      panel(pickCase(ctx), div("controls", prev, play, next), slider, timeline),
      evidence,
    ),
  );
  function refresh(n) {
    index = Math.max(0, Math.min(n, steps.length - 1));
    const s = steps[index];
    slider.value = index;
    slider.setAttribute("aria-valuetext", date(s.at, true));
    prev.disabled = index === 0;
    next.disabled = index === steps.length - 1;
    timeline.replaceChildren(
      ...steps
        .slice(0, n + 1)
        .reverse()
        .map((x) => {
          const b = btn(
            "branch",
            `Checkpoint ${x.step + 1}`,
            () => {
              stop();
              refresh(x.step);
            },
            span("mono", date(x.at)),
            x.delta,
            icon("right", 15),
          );
          b.ariaPressed = String(x.step === index);
          return b;
        }),
    );
    const regionForecasts = ctx.seed.calibration.ledger.filter(
      (r) => r.incidentId === inc.id && r.issuedAt <= s.at,
    );
    const snapshot = regionForecasts.filter((r) => r.issuedAt === regionForecasts.at(-1)?.issuedAt);
    const prior = regionForecasts.filter((r) => r.resolvedAt === snapshot[0]?.issuedAt);
    const geographic = steps
      .slice(0, index + 1)
      .reverse()
      .find((step) => step.regions);
    evidence.replaceChildren(
      panel(
        div("row", tag("As of " + date(s.at, true)), span("mono", `${index + 1} / ${steps.length}`)),
        el("h2", "", s.delta),
        el("p", "", s.known),
        source(s.source),
        inc.id === "au-woolworths-dc"
          ? atlas({ hubs: ctx.seed.hubs, branches: [], snapshot: geographic || {} })
          : null,
        geographic && geographic !== s
          ? el("small", "", `Last regional breakdown: ${date(geographic.at, true)}`)
          : null,
        el("h3", "", "Outlook at this point"),
        el("p", "muted", s.predicted || "No new forecast in this notice."),
        snapshot.length
          ? details(
              "Regional backtest · " + date(snapshot[0].issuedAt),
              el(
                "p",
                "muted",
                "Frequency of grocery gaps through this day. Retrospective estimate for the next full breakdown.",
              ),
              table(
                ["Region", "Estimate", "Prior outcome"],
                snapshot.map((r) => [
                  r.region,
                  pct(r.probability),
                  prior.find((x) => x.region === r.region)?.outcome === 1
                    ? "Gap"
                    : prior.length
                      ? "No gap"
                      : "Pending",
                ]),
              ),
            )
          : null,
        ...steps
          .slice(0, index)
          .reverse()
          .map((a) =>
            details(
              `${date(a.at)} · ${a.delta}`,
              el("p", "", a.known),
              a.predicted && el("p", "muted", a.predicted),
              source(a.source),
            ),
          ),
      ),
    );
  }
  refresh(0);
}

function money(ctx) {
  const { root, seed, inc } = ctx;
  const feed = div("stack");
  const load = btn("btn outline", "Refresh quotes", update, icon("refresh", 16), "Refresh quotes");
  root.append(
    title("Follow the money", "Compare trading activity with reported operational changes."),
    div(
      "split",
      panel(
        pickCase(ctx),
        el("h2", "", inc.title),
        el("p", "", inc.money),
        inc.asxTicker
          ? link(`/live?id=${inc.id}#stream`, `${inc.asxTicker} · Telegraph check`, icon("upRight"))
          : el("small", "", "No listed stock assigned."),
        source(inc.whatChanged.source),
      ),
      panel(
        div("row", el("h2", "", "ASX watchlist"), load),
        feed,
        el("small", "", "Movements are daily price changes. A price move alone cannot establish cause."),
      ),
    ),
    panel(
      el("h2", "", "Exposure assumptions"),
      div(
        "statline",
        Object.values(inc.scenarios).map((s) => stat(`Simulation · ${s.days}d`, aud(s.revenueExposedAudM))),
      ),
      el("p", "", inc.scenarios.baseline.assumption),
      source(inc.scenarios.baseline.source),
    ),
    panel(
      el("h2", "", "Historical comparison"),
      ...seed.historicalBenchmarks.map((h) =>
        div("item", source({ ...h, label: h.event }), el("p", "", h.summary)),
      ),
    ),
  );
  function draw(quotes, msg) {
    feed.replaceChildren(
      el("small", "", msg),
      table(
        ["ASX", "Company", "AUD", "Daily", "Source"],
        quotes.map((q) => {
          const price = q.priceAud ?? q.price_aud,
            delta = price ? (q.changePct ?? q.change_pct) : null;
          return [
            q.code === inc.asxTicker ? tag(q.code) : q.code,
            q.name,
            price ? Number(price).toFixed(2) : "N/A",
            delta == null
              ? "N/A"
              : span(delta >= 0 ? "teal" : "High", `${delta >= 0 ? "+" : ""}${Number(delta).toFixed(2)}%`),
            price ? (q.source === "live-asx-markit" ? "ASX" : "Snapshot") : "Unavailable",
          ];
        }),
      ),
    );
  }
  async function update() {
    load.disabled = true;
    try {
      const d = await request("/api/market");
      if (!Array.isArray(d.quotes) || !d.quotes.length) throw Error();
      draw(
        d.quotes,
        `Checked ${new Date().toLocaleTimeString("en-AU")} · ${d.quotes.filter((q) => q.source === "live-asx-markit").length} live quotes`,
      );
    } catch {
      draw(seed.mcpEvidence.asx_quotes, "Market feed unavailable. Showing saved prices.");
    } finally {
      load.disabled = false;
    }
  }
  draw(seed.mcpEvidence.asx_quotes, "Checking ASX…");
  update();
}
function footprint({ root, seed }) {
  const states = ["NSW", "VIC", "QLD", "WA", "SA", "TAS", "ACT", "NT"];
  const stored = getStorage("cascade-footprint", {
    states: ["NSW", "VIC"],
    sociSectors: ["food-grocery"],
    dependencies: ["distribution"],
  });
  const profile = {};
  let seq = 0;
  const output = div("stack"),
    input = el("input");
  input.type = "text";
  input.ariaLabel = "Organisation";
  input.maxLength = 80;
  input.placeholder = "Organisation name";
  input.value = typeof stored.orgName === "string" ? stored.orgName.slice(0, 80) : "";
  input.oninput = () => save("cascade-footprint", { ...profile, orgName: input.value });
  const filters = panel(
    el("h2", "", "Operating profile"),
    input,
    el("small", "", "The name stays on this device. Only selections go to the exposure service."),
  );
  for (const [key, title, rows] of [
    ["states", "Regions", states.map((id) => ({ id, name: id }))],
    ["sociSectors", "SOCI sectors & industries", seed.sociSectors],
    ["dependencies", "Services & suppliers", seed.sharedInfrastructure],
  ]) {
    profile[key] = rows
      .filter((r) => Array.isArray(stored[key]) && stored[key].includes(r.id))
      .map((r) => r.id);
    filters.append(
      el("h3", "", title),
      div(
        "options",
        rows.map((r) => {
          const box = el("input");
          box.type = "checkbox";
          box.checked = profile[key].includes(r.id);
          box.onchange = () => {
            profile[key] = box.checked ? [...profile[key], r.id] : profile[key].filter((s) => s !== r.id);
            save("cascade-footprint", { ...profile, orgName: input.value });
            update();
          };
          return el("label", "check", box, r.name + (r.actRef === "Additional industry" ? " (other)" : ""));
        }),
      ),
    );
  }
  filters.append(
    link(
      "https://www.cisc.gov.au/legislation-regulation-and-compliance/soci-act-2018",
      "SOCI Act coverage",
      icon("upRight"),
    ),
  );
  root.append(
    title(
      "My footprint",
      "Find incidents relevant to your operations. Matches identify exposure, not compromise.",
    ),
    div("split equal", filters, output),
  );
  async function update() {
    const n = ++seq;
    try {
      const { evaluation: r } = await request("/api/footprint", profile);
      if (n !== seq) return;
      if (!Array.isArray(r.exposures)) throw Error();
      output.replaceChildren(
        panel(
          div("statline", stat("Sector + region", r.directCount), stat("Potential overlap", r.indirectCount)),
          ...r.exposures.map((x) =>
            div(
              "item",
              div(
                "row",
                link(`/live?id=${x.incidentId}`, x.organisation, icon("upRight", 16)),
                tag(x.direct ? "Direct match" : "Indirect match", x.direct ? "amber" : "teal"),
              ),
              el("small", "", [...x.matchedStates, ...x.matchedSectors, ...x.sharedDependencies].join(" · ")),
              el("p", "", x.whatChanged),
              el("strong", "", x.recommendedAction),
            ),
          ),
          r.exposures.length ? null : el("p", "muted", "No matches. Try adding an industry or service."),
        ),
      );
    } catch {
      if (seq === n) output.replaceChildren(btn("btn outline", "Retry exposure check", update));
    }
  }
  update();
}
function calibration({ root, seed }) {
  const { metrics, ledger } = seed.calibration;
  const scope = panel(
    el("h2", "", "Telegraph receipts"),
    el(
      "p",
      "muted",
      "Recorded requests show the question and response. They do not certify the incident. Invoice and stock examples use simulated inputs.",
    ),
    ...seed.mcpEvidence.mcp_investigations.map((r) =>
      details(
        `${r.miner} · ${date(r.executed_at)}`,
        el("p", "", r.question),
        el("small", "", r.receipt_hash),
        json(r),
      ),
    ),
  );
  scope.id = "scope";
  root.append(
    title("Forecast scores", "A walk-forward backtest of grocery gaps by state and territory."),
    panel(
      div("row", el("h2", "", "Woolworths supply notices"), tag("Historical backtest", "amber")),
      div(
        "statline",
        stat("Mean Brier score", metrics.brierScore),
        stat("Resolved", metrics.resolvedCount),
        stat("Unresolved", metrics.unresolvedCount),
      ),
      el(
        "p",
        "muted",
        "Each estimate uses the share of earlier state bulletins reporting stock gaps, including the issue date. The next state bulletin provides the outcome. This retrospective model measures one event, not a live miner track record.",
      ),
      details(
        "Evidence and calculation",
        el(
          "p",
          "",
          "Brier score = mean squared difference between the estimated probability and a 0 or 1 outcome. Lower is better. Open outcomes are excluded.",
        ),
        div("sources", ledger.at(-1).inputs.map(source)),
      ),
      table(
        ["At", "Region", "Gap probability", "Outcome", "Next bulletin", "Squared error"],
        ledger.map((r) => [
          date(r.issuedAt),
          r.region,
          pct(r.probability),
          r.outcome == null ? "Unresolved" : r.outcome ? "Gap" : "No gap",
          r.source ? link(r.source.url, date(r.source.at), icon("upRight", 14)) : "Pending",
          r.outcome == null ? "Pending" : ((r.probability - r.outcome) ** 2).toFixed(4),
        ]),
      ),
    ),
    scope,
  );
}
function developers({ root, inc }) {
  const output = div("stack");
  const examples = [
    [
      "List incidents",
      "/api/mcp",
      {
        jsonrpc: "2.0",
        id: 1,
        method: "tools/call",
        params: { name: "cascade_list_incidents", arguments: {} },
      },
    ],
    [
      "Check exposure",
      "/api/mcp",
      {
        jsonrpc: "2.0",
        id: 2,
        method: "tools/call",
        params: {
          name: "cascade_check_footprint",
          arguments: { states: ["VIC"], sociSectors: ["food-grocery"] },
        },
      },
    ],
    [
      "Live pulse (MCP)",
      "/api/mcp",
      {
        jsonrpc: "2.0",
        id: 3,
        method: "tools/call",
        params: { name: "cascade_live_pulse", arguments: {} },
      },
    ],
    ["Live telemetry", "/api/live-feed"],
    ["Replay", "/api/incidents?id=au-woolworths-dc&replay_step=1"],
    ["Signals", "/api/signals"],
    ["Signed sample", "/api/webhooks", { incidentId: inc.id }],
  ];
  let index = 0;
  const code = el("pre", "");
  function update(v) {
    index = +v;
    const [, endpoint, body] = examples[index];
    code.textContent =
      `${body ? "POST" : "GET"} ${location.origin}${endpoint}` +
      (body ? "\n\n" + JSON.stringify(body, null, 2) : "");
    output.replaceChildren();
  }
  const run = btn("btn primary", "Run request", async () => {
    const i = index;
    run.disabled = true;
    const [, endpoint, body] = examples[i];
    try {
      const data = await request(endpoint, body);
      if (i === index) output.replaceChildren(json(data));
    } catch {
      output.replaceChildren(el("p", "notice", "No response. Retry the request."));
    } finally {
      run.disabled = false;
    }
  });
  const web = panel(
    el("h2", "", "REST & webhooks"),
    el(
      "p",
      "muted",
      "The signed sample uses a public demo key. Scheduled delivery uses a separate server-configured HTTPS destination and secret.",
    ),
    table(
      ["Route", "Usage"],
      [
        ["/api/incidents", "GET · notices, scenarios and regional reports"],
        ["/api/investigate", "POST · check a case with Telegraph"],
        ["/api/signals", "GET · monitor history"],
        ["/api/live-feed", "GET · edge-cached CISA KEV, ASX & Telegraph telemetry"],
        ["/api/detonate", "POST · hypothetical disruption"],
        ["/api/footprint", "POST · profile matching"],
        ["/api/market", "GET · ASX quotes"],
        ["/api/mcp", "POST · JSON-RPC tools"],
        ["/api/webhooks", "POST · signed sample"],
      ],
    ),
  );
  web.id = "webhooks";
  root.append(
    title("Agent console", "Run an example against the same services as the map."),
    div(
      "split equal",
      panel(
        el("h2", "", "Try a request"),
        option(
          examples.map(([s], i) => [String(i), s]),
          "0",
          "Request example",
          update,
        ),
        code,
        run,
        output,
        link("/api/mcp", "MCP tool schemas", icon("arrow")),
      ),
      web,
    ),
  );
  update(0);
}
export function renderPage(ctx) {
  const handler = {
    "/detonate": detonate,
    "/replay": replayPage,
    "/footprint": footprint,
    "/money": money,
    "/calibration": calibration,
    "/developers": developers,
  }[ctx.route];
  if (handler) handler(ctx);
  else
    ctx.root.append(
      title("Page not found", "Use the workspace menu to continue.", link("/live", "Return to map")),
    );
  if (location.hash)
    requestAnimationFrame(() => document.getElementById(location.hash.slice(1))?.scrollIntoView());
}
