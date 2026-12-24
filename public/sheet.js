// SPDX-License-Identifier: Apache-2.0
// Bottom sheet for phones and portrait tablets: three snap points, drag with momentum, spring settle.
// The map above it stays interactive; the sheet height is published as --sheet-h for the timeline and map insets.
const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

export function createSheet(sheet, handle, { onSnap = () => {} } = {}) {
  const mq = matchMedia("(max-width: 899px)");
  const snaps = () => {
    const h = innerHeight;
    return { peek: Math.min(196, h * 0.3), half: h * 0.52, full: h - 72 };
  };
  let current = "peek",
    height = 0,
    raf = 0,
    velocity = 0;
  const set = (h) => {
    height = h;
    sheet.style.setProperty("--h", `${Math.round(h)}px`);
    document.documentElement.style.setProperty("--sheet-h", `${Math.round(mq.matches ? h : 0)}px`);
  };
  function settle(name, v = 0) {
    cancelAnimationFrame(raf);
    current = name;
    sheet.dataset.snap = name;
    const target = snaps()[name];
    if (reduced()) return set(target), onSnap(name);
    // Critically damped spring, so the sheet never overshoots past a snap.
    let x = height,
      vel = v;
    const k = 260,
      c = 2 * Math.sqrt(k) * 0.92;
    let last = performance.now();
    const step = (now) => {
      const dt = Math.min(0.032, (now - last) / 1000);
      last = now;
      const a = -k * (x - target) - c * vel;
      vel += a * dt;
      x += vel * dt;
      set(x);
      if (Math.abs(x - target) > 0.5 || Math.abs(vel) > 5) raf = requestAnimationFrame(step);
      else set(target), onSnap(name);
    };
    raf = requestAnimationFrame(step);
  }
  let start = null;
  handle.addEventListener("pointerdown", (e) => {
    if (!mq.matches || e.target.closest("button:not(.sheet-grip),a,input,select")) return;
    handle.setPointerCapture(e.pointerId);
    cancelAnimationFrame(raf);
    start = { y: e.clientY, h: height, t: performance.now(), last: e.clientY, lt: performance.now() };
    sheet.classList.add("dragging");
  });
  handle.addEventListener("pointermove", (e) => {
    if (!start) return;
    const s = snaps();
    const h = Math.max(s.peek * 0.6, Math.min(s.full + 20, start.h + (start.y - e.clientY)));
    const now = performance.now();
    velocity = ((start.last - e.clientY) / Math.max(1, now - start.lt)) * 1000;
    start.last = e.clientY;
    start.lt = now;
    set(h);
  });
  const release = () => {
    if (!start) return;
    sheet.classList.remove("dragging");
    const moved = Math.abs(start.h - height) > 6;
    start = null;
    const s = snaps();
    if (!moved) return settle(current === "peek" ? "half" : current === "half" ? "full" : "half");
    const projected = height + velocity * 0.18;
    const name = Object.entries(s).sort((a, b) => Math.abs(a[1] - projected) - Math.abs(b[1] - projected))[0][0];
    settle(name, velocity);
  };
  handle.addEventListener("pointerup", release);
  handle.addEventListener("pointercancel", release);
  handle.addEventListener("keydown", (e) => {
    if (!mq.matches) return;
    const order = ["peek", "half", "full"];
    const i = order.indexOf(current);
    if (e.key === "ArrowUp") settle(order[Math.min(2, i + 1)]);
    else if (e.key === "ArrowDown") settle(order[Math.max(0, i - 1)]);
    else return;
    e.preventDefault();
  });
  const sync = () => (mq.matches ? set(snaps()[current]) : set(0));
  mq.addEventListener("change", sync);
  addEventListener("resize", sync);
  sync();
  return {
    open: (name = "half") => mq.matches && settle(name),
    get snap() {
      return current;
    },
    get mobile() {
      return mq.matches;
    },
  };
}
