// SPDX-License-Identifier: Apache-2.0
export function el(tag, cls, ...items) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  node.append(...items.flat().filter((x) => x != null && x !== false));
  return node;
}
export const div = (cls, ...kids) => el("div", cls, ...kids);
export const span = (cls, ...kids) => el("span", cls, ...kids);
export const $ = (q) => document.querySelector(q);
export function svg(tag, attrs, ...children) {
  const node = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  node.append(...children);
  return node;
}
const paths = {
  down: "m6 9 6 6 6-6",
  right: "m9 6 6 6-6 6",
  left: "m15 6-6 6 6 6",
  arrow: "M4 12h16m-6-6 6 6-6 6",
  upRight: "M6 18 18 6M7 6h11v11",
  x: "m6 6 12 12m0-12L6 18",
  plus: "M5 12h14m-7-7v14",
  minus: "M5 12h14",
  expand: "M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6",
  collapse: "M9 3v6H3m18 0h-6V3m0 18v-6h6M3 15h6v6",
  moon: "M21 14a9.25 9.25 0 1 1-11-11 8 8 0 0 0 11 11Z",
  sun: "M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5",
  menu: "M3 6h18M3 12h18M3 18h18",
  search: "M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0m-2 5 6 6",
  filter: "M3 7h4m4 0h10M3 17h10m4 0h4M11 7a2 2 0 1 1-4 0 2 2 0 0 1 4 0m6 10a2 2 0 1 1-4 0 2 2 0 0 1 4 0",
  footprint:
    "M3 11a9 9 0 0 1 18 0v2M3 15l-.5 2M7 20c1-3 1-6 1-9a4 4 0 1 1 8 0c0 4 0 6-1 10m-4 0c1-4 1-6 1-10m8 5-.3 2",
  signal: "M1 12h5l3-9 5.5 18 3-9H23",
  pulse: "M3 10v4m4-8v12M12 3v18m5-14v10m4-8v6",
  radio:
    "M14 12a2 2 0 1 1-4 0 2 2 0 0 1 4 0M8 8a5.7 5.7 0 0 0 0 8m8 0a5.7 5.7 0 0 0 0-8M5 5a10 10 0 0 0 0 14m14 0a10 10 0 0 0 0-14",
  layers: "m2 7 10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5",
  pin: "M19 10c0 5-7 12-7 12s-7-7-7-12a7 7 0 1 1 14 0ZM14.5 10a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0",
  reset: "M20 12a8 8 0 1 1-16 0 8 8 0 0 1 16 0M12 1v4m0 14v4M1 12h4m14 0h4M14 12a2 2 0 1 1-4 0 2 2 0 0 1 4 0",
  replay: "M3 11a9 9 0 1 1 2 7M3 5v6h6m3-4v5l3 2",
  bolt: "M14 2 4 14h7l-1 8 10-12h-7z",
  play: "M6 3v18l14-9Z",
  pause: "M6 4h4v16H6zm8 0h4v16h-4z",
  cart: "M2 4h3l3 12h11l3-9H6M11 20a1 1 0 1 1-2 0 1 1 0 1 1 2 0m8 0a1 1 0 1 1-2 0 1 1 0 1 1 2 0",
  parcel: "m3 7 9-5 9 5v10l-9 5-9-5zM3 7l9 5 9-5m-9 5v10M8 4.3l9 5v4",
  bank: "M2 9h20L12 3zM5 12v6m5-6v6m4-6v6m5-6v6M2 21h20",
  civic: "M2 21h20M5 21V10h14v11M9 13v5m6-5v5M6 10a6 6 0 0 1 12 0m-6-6V1",
  hammer: "m3 18 10-10 3 3L6 21H3zm7-13 3-3 8 8-3 3ZM11 5l-4 1",
  cloud: "M7 18a5 5 0 1 1 0-10 6.5 6.5 0 0 1 12 2 4 4 0 0 1-1 8z",
  share: "M12 15V2M7 7l5-5 5 5M4 12v8h16v-8",
  clock: "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l3 2",
  graph:
    "M5 8v8M7 6h10M7 18h10M17 6a2 2 0 1 1 4 0 2 2 0 1 1-4 0M3 6a2 2 0 1 1 4 0 2 2 0 1 1-4 0M3 18a2 2 0 1 1 4 0 2 2 0 1 1-4 0M17 18a2 2 0 1 1 4 0 2 2 0 1 1-4 0",
  book: "M5 2h10l5 5v15H5zM14 2v6h6M9 12h7m-7 5h5",
  check: "m5 12 4 4 10-10",
  money: "m2 17 7-7 5 5 8-9m-7 0h7v7",
  shield: "M12 2 3.5 6v5c0 6 5.5 9 8.5 11 3-2 8.5-5 8.5-11V6ZM8 12l3 3 5-6",
  anchor: "M12 8v13M5 11h14M3 15c0 3 5 6 9 6s9-3 9-6M15 5a3 3 0 1 1-6 0 3 3 0 0 1 6 0",
  map: "M3 5l6-3 6 3 6-3v17l-6 3-6-3-6 3zm6-3v17m6-14v17",
  info: "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 11v5m0-9v.5",
  download: "M12 3v13m-5-5 5 5 5-5M4 16v5h16v-5",
  refresh: "M20 10a8.2 8.2 0 1 0-.5 6M20 4v6h-6",
  rings: "M12 12m-2 0a2 2 0 1 0 4 0 2 2 0 1 0-4 0M12 12m-6 0a6 6 0 1 0 12 0 6 6 0 1 0-12 0M12 12m-10 0a10 10 0 1 0 20 0 10 10 0 1 0-20 0",
  globe: "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3",
  target: "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0M13 12a1 1 0 1 1-2 0 1 1 0 0 1 2 0",
  user: "M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0M4 21c0-4 3.6-7 8-7s8 3 8 7",
  command: "M9 6a3 3 0 1 0-3 3h12a3 3 0 1 0-3-3v12a3 3 0 1 0 3-3H6a3 3 0 1 0 3 3z",
  question: "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6V14m0 3v.5",
  quote: "M7 7h4v4c0 3-1.5 5-4 6m8-10h4v4c0 3-1.5 5-4 6",
  spark: "M12 3v4m0 10v4M3 12h4m10 0h4M6 6l2.5 2.5m7 7L18 18M6 18l2.5-2.5m7-7L18 6",
  chart: "M3 20h18M6 16l4-5 3 3 5-7",
  list: "M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01",
  external: "M14 4h6v6m0-6L10 14M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5",
};
export function icon(name, size = 18) {
  return svg(
    "svg",
    {
      class: "icon",
      width: size,
      height: size,
      viewBox: "0 0 24 24",
      fill: ["play", "pause"].includes(name) ? "currentColor" : "none",
      stroke: "currentColor",
      "stroke-width": 1.8,
      "stroke-linejoin": "round",
      "stroke-linecap": "round",
      "aria-hidden": true,
    },
    svg("path", { d: paths[name] }),
  );
}
export function btn(cls, label, action, ...kids) {
  const b = el("button", cls, ...(kids.length ? kids : [label]));
  b.type = "button";
  if (!b.textContent.trim()) b.setAttribute("aria-label", label);
  b.addEventListener("click", action);
  return b;
}
export function tool(name, label, action) {
  const b = btn("square", label, action, icon(name));
  b.title = label;
  return b;
}
export function link(href, ...kids) {
  const a = el("a", "", ...kids);
  a.href = href;
  if (href.startsWith("https://")) {
    a.target = "_blank";
    a.rel = "noopener noreferrer";
  }
  return a;
}
export const date = (s, year = false) =>
  new Date(s).toLocaleDateString("en-AU", {
    day: "numeric",
    month: "short",
    year: year ? "numeric" : undefined,
    timeZone: "UTC",
  });
export const pct = (n) => (n == null ? "Unknown" : `${Math.round(n * 100)}%`);
export const aud = (n) => (n == null ? "Unknown" : `$${Number(n.toFixed(1)).toLocaleString("en-AU")}M`);
export const json = (data) => el("pre", "", JSON.stringify(data, null, 2));
export function details(label, ...kids) {
  return el("details", "", el("summary", "", label), ...kids);
}
export function source(s) {
  if (!s) return null;
  return link(
    /^https:\/\//.test(s.url) ? s.url : "/live",
    span("", s.label || s.publisher || "Source", s.at || s.publishedAt ? el("small", "", date(s.at || s.publishedAt, true)) : null),
    icon("upRight", 16),
  );
}
export function modal(title, ...kids) {
  const dialog = document.getElementById("modal");
  const heading = el("h2", "", title);
  heading.id = "popup-title";
  $("#popup").replaceChildren(
    div(
      "row modal-head",
      heading,
      tool("x", "Close", () => dialog.close()),
    ),
    ...kids,
  );
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
}
let timeout;
export function toast(text) {
  const box = $(".toast");
  box.textContent = text;
  box.hidden = false;
  clearTimeout(timeout);
  timeout = setTimeout(() => (box.hidden = true), 3400);
}
export function getStorage(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (raw && raw.length < 50000) return JSON.parse(raw) ?? fallback;
  } catch {}
  return fallback;
}
export function save(key, val) {
  try {
    localStorage.setItem(key, JSON.stringify(val));
  } catch {
    toast("Storage unavailable. Changes last for this visit.");
  }
}
export async function request(url, body, timeout = 24000) {
  const r = await fetch(url, {
    signal: AbortSignal.timeout(timeout),
    ...(body
      ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }
      : {}),
  });
  if (!r.ok || !r.headers.get("content-type")?.includes("json")) throw Error(`Request failed (${r.status})`);
  const reader = r.body.getReader(),
    decoder = new TextDecoder();
  let length = 0,
    text = "";
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if ((length += value.length) > 2_000_000) {
      await reader.cancel();
      throw Error("Response too large");
    }
    text += decoder.decode(value, { stream: true });
  }
  const data = JSON.parse(text + decoder.decode());
  if (!data || typeof data !== "object" || data.ok === false) throw Error("Invalid response");
  return data;
}
