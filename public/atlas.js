// SPDX-License-Identifier: LicenseRef-zkasuran-SAND-1.0
import { coast, states } from "./data/coast.js";
import { svg, div, el, span, icon, btn, tool, modal } from "./ui.js";

const coords = (h) => [(h.lon - 110) * 16.2, (-h.lat - 7) * 18];
const labels = {
  SYD: ["Sydney", 20, 2],
  MEL: ["Melbourne", -18, 29],
  BNE: ["Brisbane", 17, -3],
  CBR: ["Canberra", 20, 22],
  ADL: ["Adelaide", -16, 18],
  PER: ["Perth", 16, 0],
  HBA: ["Hobart", 15, 6],
  DRW: ["Darwin", -14, -12],
  GVB: ["Goulburn", -18, -14],
  SUN: ["Sunshine Coast", -15, -14],
};
const stateNames = {
  WA: [193, 322],
  NT: [411, 217],
  SA: [391, 398],
  QLD: [562, 251],
  NSW: [517, 446],
  VIC: [522, 509],
  TAS: [549, 644],
};
const names = ["Focus", "1st order", "2nd order", "3rd order"];
const axis = ({ x, y, label, align = "middle", cls = "state-name" }) =>
  svg("text", { x, y, class: cls, "text-anchor": align, "dominant-baseline": "central" }, label);
function activate(node, label, action) {
  node.setAttribute("tabindex", 0);
  node.setAttribute("role", "button");
  node.setAttribute("aria-label", label);
  node.addEventListener("click", action);
  node.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      action();
    }
  });
}
// Each branch is a relationship, never a vehicle route. Bend the shorter lines
// independently so their hit targets stay apart around the eastern seaboard.
function curve(a, b, to) {
  const [x, y] = a,
    [u, v] = b;
  if (x === u && y === v) return `M${x},${y}c-94 -65 49 -104 0 0`;
  const bias = {
    DRW: [-240, -30],
    BNE: [-103, -35],
    MEL: [32, 64],
    CBR: [-56, -13],
    ADL: [-21, -122],
    HBA: [-80, 34],
    PER: [-20, -185],
    SYD: [24, -96],
    GVB: [-64, -18],
  }[to] || [-35, -60];
  return `M${x},${y} Q${(u + x) / 2 + bias[0]} ${(y + v) / 2 + bias[1]} ${u} ${v}`;
}

export function atlas({ hubs, focus, branches, select, onHub, sim = false, snapshot = null }) {
  const stage = div("map-stage");
  const canvas = svg("svg", {
    viewBox: "-35 18 880 688",
    class: "au-svg",
    role: "group",
    "aria-label": "Australian impact map",
  });
  const world = svg("g", { class: "world" });
  const base = svg(
    "g",
    { class: "basemap", "aria-hidden": true },
    svg("image", { href: "/data/relief.webp", width: 810, height: 720, preserveAspectRatio: "none" }),
    svg("path", { d: coast, class: "land" }),
    ...Object.entries(states).map(([code, d]) => svg("path", { d, class: "state-line", "data-code": code })),
    svg("path", { d: coast, class: "coast" }),
  );
  world.append(base);
  if (snapshot) {
    stage.classList.add("historical");
    for (const area of base.querySelectorAll(".state-line")) {
      if (snapshot.regions?.includes(area.dataset.code)) area.classList.add("observed");
    }
  }
  for (const [label, [x, y]] of Object.entries(stateNames)) base.append(axis({ x, y, label }));
  const active = new Map();
  if (focus) active.set(focus, 0);
  const lines = svg("g", { class: "all-lines" });
  world.append(lines);
  for (const br of branches) {
    for (const id of br.hubs) {
      const from = br.from || focus;
      if (!from || !hubs[id]) continue;
      if (!active.has(id)) active.set(id, br.order);
      const d = curve(coords(hubs[from]), coords(hubs[id]), id);
      const g = svg(
        "g",
        { class: `arc order-${br.order}`, "data-order": br.order },
        svg("path", { d, class: "hit" }),
        svg("path", { d, class: "aura" }),
        svg("path", { d, class: "route-line" }),
        svg("path", { d, class: "draw", pathLength: 1 }),
        svg("path", { d, class: "packet", pathLength: 1 }),
      );
      g.style.setProperty("--delay", `${(br.order - 1) * 240 + active.size * 45}ms`);
      activate(g, `${br.category}: ${hubs[id].name}`, () => select(br));
      lines.append(g);
    }
  }
  for (const [id, hub] of Object.entries(hubs)) {
    if (!active.has(id) && ["SUN", "GVB"].includes(id)) continue;
    const [x, y] = coords(hub),
      [label, dx, dy] = labels[id];
    const order = active.get(id),
      featured = order === 0;
    const g = svg("g", {
      transform: `translate(${x},${y})`,
      class: `hub-node ${order != null ? "order-" + order : "neutral"}`,
      "data-order": order ?? "",
    });
    g.append(svg("circle", { r: 17, class: "hit" }));
    if (order != null) {
      g.append(
        svg("circle", { r: featured ? 32 : 19, class: "wash" }),
        svg("circle", { r: featured ? 20 : 12, class: "halo" }),
      );
      if (featured)
        g.append(svg("circle", { r: 21, class: "wave" }), svg("circle", { r: 21, class: "wave late" }));
    }
    g.append(svg("circle", { r: featured ? 9 : order != null ? 6.5 : 4.2, class: "hub-dot" }));
    if (featured) g.append(svg("circle", { r: 3.2, fill: "white" }));
    const txt = axis({ x: dx, y: dy, label, align: dx < 0 ? "end" : "start", cls: "hub-label" });
    g.append(txt);
    if (!snapshot)
      activate(g, `${hub.name}: ${hub.role}`, () =>
        onHub(
          hub,
          branches.filter((b) => b.hubs.includes(id)),
        ),
      );
    world.append(g);
  }
  canvas.append(world);
  stage.append(canvas);
  if (snapshot) {
    stage.append(
      div(
        "map-bottom",
        span(
          "history-label",
          icon("clock", 16),
          snapshot.regions?.length
            ? `Stock gaps reported · ${snapshot.regions.join(" / ")}`
            : "No regional breakdown at this checkpoint",
        ),
      ),
    );
    return stage;
  }
  let zoom = 1,
    x = 0,
    y = 0,
    drag = null;
  function frame() {
    const lim = 390 * (zoom - 1);
    x = Math.min(lim, Math.max(-lim, x));
    y = Math.min(lim, Math.max(-lim, y));
    world.style.transform = `translate(${x}px,${y}px) scale(${zoom})`;
    stage.classList.toggle("zoomed", zoom > 1);
    minus.disabled = zoom <= 1;
    plus.disabled = zoom >= 3;
  }
  function scale(ratio) {
    zoom = Math.max(1, Math.min(3, zoom + ratio));
    frame();
  }
  const plus = tool("plus", "Zoom in", () => scale(0.5)),
    minus = tool("minus", "Zoom out", () => scale(-0.5));
  const reset = tool("reset", "Reset map", () => {
    zoom = 1;
    frame();
  });
  const layers = tool("layers", "Map layers", () => {
    const options = [
      ["Show terrain", "plain"],
      ["City labels", "hide-cities"],
      ["State borders", "hide-borders"],
      ["Impact paths", "hide-lines"],
    ];
    modal(
      "Map layers",
      ...options.map(([title, cls]) => {
        const box = el("input");
        box.type = "checkbox";
        box.checked = !stage.classList.contains(cls);
        box.onchange = () => stage.classList.toggle(cls, !box.checked);
        return el("label", "check", box, title);
      }),
      el(
        "p",
        "muted",
        "Paths connect related impacts. They do not identify an attack origin or trace freight movements.",
      ),
    );
  });
  const expand = tool("expand", "Expand map", () => {
    const full = stage.classList.toggle("expanded");
    expand.replaceChildren(icon(full ? "collapse" : "expand"));
    expand.setAttribute("aria-label", full ? "Exit full map" : "Expand map");
    expand.title = expand.ariaLabel;
  });
  stage.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && stage.classList.contains("expanded")) expand.click();
  });
  canvas.addEventListener("pointerdown", (e) => {
    if (zoom === 1 || e.target.closest("[role=button]")) return;
    canvas.setPointerCapture(e.pointerId);
    drag = [e.clientX, e.clientY, x, y];
    stage.classList.add("dragging");
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!drag) return;
    const k = canvas.getScreenCTM().a;
    x = drag[2] + (e.clientX - drag[0]) / k;
    y = drag[3] + (e.clientY - drag[1]) / k;
    frame();
  });
  canvas.addEventListener("lostpointercapture", () => {
    drag = null;
    stage.classList.remove("dragging");
  });
  const pause = tool("pause", "Pause map animation", () => {
    const paused = stage.classList.toggle("paused");
    pause.title = paused ? "Play map animation" : "Pause map animation";
    pause.setAttribute("aria-label", pause.title);
    pause.replaceChildren(icon(paused ? "play" : "pause", 15));
  });
  pause.classList.add("pause");
  if (!focus) pause.hidden = true;
  const legend = div(
    "legend",
    ...names.map((label, i) => span("order-" + i, el("i"), i === 0 && sim ? "Origin" : label)),
  );
  stage.append(
    div("map-tools", div("glass", layers, expand), div("glass", plus, minus, reset), div("glass", pause)),
    div(
      "map-bottom",
      legend,
      btn(
        "explain",
        "Read map key",
        () =>
          modal(
            "Map key",
            el(
              "p",
              "",
              sim
                ? "All disruption paths are hypothetical."
                : "Markers represent Australian regions using their capital cities. The focus is a reference point. Lines group impacts by order, not physical routes or the origin of an attack.",
            ),
            ...branches.map((b) =>
              div("item", el("strong", "", `${b.order}. ${b.category}`), el("p", "muted", b.headline)),
            ),
          ),
        icon("info", 16),
      ),
    ),
  );
  if (!focus)
    stage.append(
      div(
        "national",
        div("row", icon("map", 17), "National scope"),
        el("small", "", "No regional breakdown reported"),
        ...branches.map((b) =>
          btn(
            "national-branch order-" + b.order,
            b.category,
            () => select(b),
            span("mono", "0" + b.order),
            b.category,
            icon("right", 14),
          ),
        ),
      ),
    );
  frame();
  return stage;
}
