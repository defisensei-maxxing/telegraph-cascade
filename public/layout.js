// SPDX-License-Identifier: Apache-2.0
// Positions for cascade nodes in two layouts that share one coordinate space:
//   geo    headquarters on the map of Australia; overseas headquarters on a ring by bearing from the origin;
//          nodes without a recorded location orbit the organisation that links them (styled as unplaced).
//   rings  origin in the centre, one ring per order of consequence.
export const project = (lon, lat) => [(lon - 110) * 16.2, (-lat - 7) * 18];
export const CENTER = [384, 362];
export const RING = { rx: 430, ry: 372 };
const TAU = Math.PI * 2;

function bearing(lat1, lon1, lat2, lon2) {
  const r = Math.PI / 180;
  const y = Math.sin((lon2 - lon1) * r) * Math.cos(lat2 * r);
  const x = Math.cos(lat1 * r) * Math.sin(lat2 * r) - Math.sin(lat1 * r) * Math.cos(lat2 * r) * Math.cos((lon2 - lon1) * r);
  return Math.atan2(y, x); // radians clockwise from north
}
const hash = (s) => [...String(s)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

export function parentsOf(graph) {
  const origin = graph.nodes.find((n) => n.depth === 0);
  const parent = new Map();
  const depth = new Map(graph.nodes.map((n) => [n.id, n.depth ?? 99]));
  for (const l of graph.links) {
    if (l.kind === "infrastructure") continue;
    const [a, b] = (depth.get(l.from) ?? 99) <= (depth.get(l.to) ?? 99) ? [l.from, l.to] : [l.to, l.from];
    if (!parent.has(b) && b !== origin?.id) parent.set(b, a);
  }
  return parent;
}

export function geoLayout(graph, { showProviders = false } = {}) {
  const pos = new Map();
  const origin = graph.nodes.find((n) => n.depth === 0);
  const o = origin?.place?.lat != null ? origin.place : { lat: -33.87, lon: 151.21 };
  const parent = parentsOf(graph);
  const intl = [];
  const orbiting = [];
  for (const n of graph.nodes) {
    const p = n.place;
    if (n.depth === 0) {
      pos.set(n.id, { xy: p?.lat != null && p.country === "Australia" ? project(p.lon, p.lat) : [...CENTER], placed: p?.lat != null });
      continue;
    }
    if (n.kind === "provider" && !showProviders) continue;
    if (n.kind === "provider") intl.push(n);
    else if (n.kind === "market" || n.kind === "sector") orbiting.push(n);
    else if (p?.lat != null && p.country === "Australia") pos.set(n.id, { xy: project(p.lon, p.lat), placed: true });
    // Overseas headquarters matter for suppliers; for demand that may move between shops, the Australian
    // operation matters and its location is not recorded, so those stay beside the origin.
    else if (p?.lat != null && !(n.tags || []).includes("possible beneficiary")) intl.push(n);
    else orbiting.push(n);
  }
  // Overseas: on the outer ring, at the bearing from the origin. Providers have no single location.
  intl.forEach((n, i) => {
    const b = n.place?.lat != null ? bearing(o.lat, o.lon, n.place.lat, n.place.lon) : (i / Math.max(1, intl.length)) * TAU;
    const a = b - Math.PI / 2;
    pos.set(n.id, { xy: [CENTER[0] + RING.rx * Math.cos(a), CENTER[1] + RING.ry * Math.sin(a)], placed: n.place?.lat != null, overseas: true });
  });
  // Orbits: market and sector nodes beside their company; unplaced organisations beside the node that links them.
  const counts = new Map();
  for (const n of orbiting.sort((a, b) => (a.depth ?? 9) - (b.depth ?? 9))) {
    let anchor = parent.get(n.id);
    while (anchor && !pos.has(anchor) && parent.has(anchor)) anchor = parent.get(anchor);
    const base = pos.get(anchor) || pos.get(origin?.id) || { xy: CENTER };
    const k = counts.get(anchor) || 0;
    counts.set(anchor, k + 1);
    const r = n.kind === "market" ? 34 : n.kind === "sector" ? 52 : 66 + 16 * Math.floor(k / 7);
    const a = (hash(anchor) % 360) * (Math.PI / 180) + k * 0.92 + (n.kind === "market" ? -0.6 : 0);
    pos.set(n.id, { xy: [base.xy[0] + r * Math.cos(a), base.xy[1] + r * Math.sin(a)], placed: false, orbit: anchor });
  }
  relax(pos, graph);
  return pos;
}

// Push overlapping nodes apart while keeping each close to where its evidence puts it. Displaced nodes keep a
// leader line to their true location, as on a printed map.
function relax(pos, graph, iterations = 90) {
  const ids = [...pos.keys()];
  const home = new Map(ids.map((id) => [id, [...pos.get(id).xy]]));
  const size = new Map(graph.nodes.map((n) => [n.id, n.depth === 0 ? 44 : n.kind === "market" ? 24 : n.kind === "provider" ? 22 : 34]));
  for (let it = 0; it < iterations; it++) {
    for (let i = 0; i < ids.length; i++)
      for (let j = i + 1; j < ids.length; j++) {
        const a = pos.get(ids[i]).xy,
          b = pos.get(ids[j]).xy;
        const min = (size.get(ids[i]) + size.get(ids[j])) / 2 + 4;
        let dx = b[0] - a[0],
          dy = b[1] - a[1];
        let d = Math.hypot(dx, dy);
        if (d >= min) continue;
        if (d < 0.01) [dx, dy, d] = [Math.cos(i + j), Math.sin(i + j), 1];
        const push = (min - d) / 2;
        a[0] -= (dx / d) * push;
        a[1] -= (dy / d) * push;
        b[0] += (dx / d) * push;
        b[1] += (dy / d) * push;
      }
    for (const id of ids) {
      const p = pos.get(id).xy,
        h = home.get(id);
      p[0] += (h[0] - p[0]) * 0.035;
      p[1] += (h[1] - p[1]) * 0.035;
    }
  }
  for (const id of ids) {
    const v = pos.get(id),
      h = home.get(id);
    if (v.placed && Math.hypot(v.xy[0] - h[0], v.xy[1] - h[1]) > 9) v.home = h;
  }
}

export function ringLayout(graph, { showProviders = false } = {}) {
  const pos = new Map();
  const parent = parentsOf(graph);
  const children = new Map();
  const nodes = graph.nodes.filter((n) => n.kind !== "provider" || showProviders || n.depth === 0);
  const origin = nodes.find((n) => n.depth === 0);
  if (!origin) return pos;
  for (const n of nodes) {
    if (n === origin) continue;
    const p = n.kind === "provider" ? origin.id : parent.get(n.id) || origin.id;
    if (!children.has(p)) children.set(p, []);
    children.get(p).push(n);
  }
  const leaves = new Map();
  const count = (id, seen = new Set()) => {
    if (seen.has(id)) return 1;
    seen.add(id);
    const kids = children.get(id) || [];
    const v = kids.length ? kids.reduce((s, k) => s + count(k.id, seen), 0) : 1;
    leaves.set(id, v);
    return v;
  };
  count(origin.id);
  const maxDepth = Math.max(1, ...nodes.map((n) => (n.kind === "provider" ? 0 : n.depth ?? 1)));
  const step = Math.min(118, 330 / maxDepth);
  pos.set(origin.id, { xy: [...CENTER], placed: true });
  const place = (id, a0, a1, d, seen = new Set()) => {
    if (seen.has(id)) return;
    seen.add(id);
    const kids = (children.get(id) || []).sort((a, b) => (a.kind > b.kind ? 1 : -1) || a.name.localeCompare(b.name));
    let a = a0;
    for (const k of kids) {
      const span = ((a1 - a0) * (leaves.get(k.id) || 1)) / Math.max(1, leaves.get(id) || 1);
      const mid = a + span / 2;
      const depth = k.kind === "provider" ? maxDepth + 1 : Math.max(d + 1, k.depth ?? d + 1);
      const r = 40 + step * depth;
      pos.set(k.id, { xy: [CENTER[0] + r * 1.18 * Math.cos(mid), CENTER[1] + r * 0.92 * Math.sin(mid)], placed: true, ring: depth });
      place(k.id, a, a + span, depth, seen);
      a += span;
    }
  };
  place(origin.id, -Math.PI / 2, (3 * Math.PI) / 2, 0);
  return pos;
}

/** A curved path from a to b that bows to one side, so parallel links stay apart. */
export function arc(a, b, seed = 0, bend = 0.18) {
  const [x1, y1] = a,
    [x2, y2] = b;
  const dx = x2 - x1,
    dy = y2 - y1;
  const d = Math.hypot(dx, dy) || 1;
  const s = (seed % 2 ? 1 : -1) * Math.min(90, d * bend);
  const cx = (x1 + x2) / 2 - (dy / d) * s,
    cy = (y1 + y2) / 2 + (dx / d) * s;
  return `M${x1.toFixed(1)},${y1.toFixed(1)} Q${cx.toFixed(1)},${cy.toFixed(1)} ${x2.toFixed(1)},${y2.toFixed(1)}`;
}
export { hash };
