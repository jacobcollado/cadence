import { useLayoutEffect, useRef, type CSSProperties } from "react";
import { flipText, reducedMotion } from "../../shared/motion";

// The hero's visual: a port at the center, and around it the page's groove
// in nested rounded rings, like contour lines around a peak. The page's line
// comes in from the left into the outermost ring and leaves from its right.
// Light circles every ring at its own steady pace, so the field slowly
// turns. Then Gallery stalls: the port lights red, every ring stops, and a
// red pulse ripples outward ring by ring, leaving each faintly red while the
// stall holds; beside the port the section, the count (ticking to 83 ms) and
// the cause seat. Then the rings start turning again from the inside out and
// the red fades. The stall comes back every few seconds.
//
// SignalLine finds this by data-signal="pass": the page's line runs into
// the rail's left edge and on from its right, at the rail's middle.
//
// Still (reduced motion): the stall, held.

const SECTION = "Gallery";
const CAUSE = "Forced layout";
const FIRST = 2600;   // ms before the first stall
const AGAIN = 7000;   // ms of turning between stalls
const STEP = 240;     // ms per refresh while stalled (five of them, to 83 ms)
const HOLD = 5;
const WAVE = 90;      // ms between rings as the ripple and the restart pass
const BUDGET = 1000 / 60;
const R = 12;         // corner radius, as the page's line

type Ring = { pts: Float32Array; len: number; speed: number; heads: number[] };

function route(pts: [number, number][]): string {
  let d = `M${pts[0][0]} ${pts[0][1]}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const [px, py] = pts[i - 1], [x, y] = pts[i], [nx, ny] = pts[i + 1];
    const k = Math.min(R, Math.hypot(x - px, y - py) / 2, Math.hypot(nx - x, ny - y) / 2);
    d += ` L${x - Math.sign(x - px) * k} ${y - Math.sign(y - py) * k} Q${x} ${y} ${x + Math.sign(nx - x) * k} ${y + Math.sign(ny - y) * k}`;
  }
  const last = pts[pts.length - 1];
  return `${d} L${last[0]} ${last[1]}`;
}

export function HeroRipple() {
  const rail = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const grooves = useRef<SVGPathElement[]>([]);
  const port = useRef<HTMLSpanElement>(null);
  const portInline = useRef<HTMLSpanElement>(null);
  const readout = useRef<HTMLSpanElement>(null);
  const count = useRef<HTMLSpanElement>(null);
  const cause = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const r = rail.current!, cv = canvas.current!, ctx = cv.getContext("2d")!;
    const still = reducedMotion();
    let W = 0, H = 0, cx = 0, cy = 0, narrow = false, tail = 140;
    let rings: Ring[] = [];
    let ringPaths: Path2D[] = [];

    const measure = () => {
      W = r.offsetWidth; H = r.offsetHeight; narrow = W < 600;
      cx = Math.round(W / 2); cy = Math.round(H * (narrow ? 0.38 : 0.5));
      tail = narrow ? 80 : 140;
      const n = narrow ? 5 : 6;
      const hw0 = narrow ? 56 : 256, hh0 = narrow ? 22 : 40;
      const dx = narrow ? 22 : 44, dy = narrow ? 14 : 22;
      const el = document.createElementNS("http://www.w3.org/2000/svg", "path");
      const ds: string[] = [];
      const old = rings;
      rings = []; ringPaths = [];
      for (let k = 0; k < n; k++) {
        const hw = hw0 + k * dx, hh = hh0 + k * dy;
        const L = cx - hw, Rr = cx + hw, T = cy - hh, B = cy + hh;
        // Clockwise from the top's middle, so angles around the center grow along it.
        const d = route([[cx, T], [Rr, T], [Rr, B], [L, B], [L, T], [cx, T]]);
        ds.push(d);
        ringPaths.push(new Path2D(d));
        el.setAttribute("d", d);
        const len = el.getTotalLength();
        const count = Math.ceil(len / 2) + 1, pts = new Float32Array(count * 2);
        for (let i = 0; i < count; i++) { const p = el.getPointAtLength(Math.min(len, i * 2)); pts[i * 2] = p.x; pts[i * 2 + 1] = p.y; }
        // A streak on the inner rings, two on the outer; each ring its own pace.
        const lights = k < 3 ? 1 : 2;
        const heads = old[k]?.heads.map((h) => (h / old[k].len) * len) ?? Array.from({ length: lights }, (_, j) => ((j / lights + k * 0.37) % 1) * len);
        rings.push({ pts, len, speed: (narrow ? 0.05 : 0.07) + k * (narrow ? 0.012 : 0.018), heads });
      }
      // The page's line runs into the outer ring's left side and out of its right.
      const hwN = hw0 + (n - 1) * dx;
      ds.push(`M0 ${cy} H${cx - hwN}`, `M${cx + hwN} ${cy} H${W}`);
      const d = ds.join(" ");
      for (const g of grooves.current) g.setAttribute("d", d);
      svg.current!.setAttribute("viewBox", `0 0 ${W} ${H}`);
      svg.current!.setAttribute("width", `${W}`); svg.current!.setAttribute("height", `${H}`);
      const dpr = devicePixelRatio || 1;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      cv.style.width = `${W}px`; cv.style.height = `${H}px`;
      // Wide: the port sits inline in the readout, the whole row centered on
      // the rings (before the first stall, while the row is empty, the port
      // stands alone at the center). Phones: the port alone at the center,
      // the readout below.
      port.current!.style.left = `${cx}px`; port.current!.style.top = `${cy}px`;
      port.current!.style.display = narrow || !readout.current!.dataset.on ? "" : "none";
      const ro = readout.current!;
      ro.style.left = `${cx}px`;
      ro.style.top = narrow ? `${cy + hh0 + (n - 1) * dy + 24}px` : `${cy}px`;
      if (narrow) ro.dataset.below = ""; else delete ro.dataset.below;
      // The signal line meets this picture at its [data-signal-y]: the rings' center line.
      r.style.setProperty("--cy", `${cy}px`);
    };
    measure();

    let colors = { on: "#35c77a", bad: "#d03b3b", dark: true };
    const readColors = () => {
      const cs = getComputedStyle(document.documentElement);
      colors = { on: cs.getPropertyValue("--signal").trim(), bad: cs.getPropertyValue("--bad").trim(), dark: document.documentElement.dataset.theme === "dark" };
    };
    readColors();

    let t = 0, nextStall = FIRST, stallAt = -1, releaseAt = -1, shown = 0;
    const stalled = () => stallAt >= 0 && releaseAt < 0;

    const step = (dt: number) => {
      t += dt;
      if (stallAt < 0 && t >= nextStall) stallAt = t;
      if (stalled() && t - stallAt >= HOLD * STEP) releaseAt = t;
      if (releaseAt >= 0 && t - releaseAt > 1200) { stallAt = -1; releaseAt = -1; nextStall = t + AGAIN; }
      rings.forEach((ring, k) => {
        // Stopped while stalled; after, each ring restarts in turn from the inside out.
        const moving = stallAt < 0 || (releaseAt >= 0 && t - releaseAt >= k * WAVE);
        if (!moving) return;
        for (let j = 0; j < ring.heads.length; j++) ring.heads[j] = (ring.heads[j] + ring.speed * dt) % ring.len;
      });
    };

    const draw = () => {
      const dpr = devicePixelRatio || 1;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      ctx.lineCap = "butt"; ctx.lineJoin = "round";
      // The ripple and the red left behind it.
      if (stallAt >= 0) {
        rings.forEach((_, k) => {
          const since = t - stallAt - k * WAVE;
          if (since < 0) return;
          const pulse = Math.exp(-since / 260);
          const fade = releaseAt >= 0 ? Math.max(0, 1 - (t - releaseAt - k * WAVE) / 700) : 1;
          const a = Math.max(pulse, 0.2) * Math.min(1, fade + (releaseAt >= 0 ? 0 : 1));
          if (a < 0.01) return;
          ctx.strokeStyle = colors.bad;
          if (colors.dark) { ctx.globalAlpha = a * 0.3; ctx.lineWidth = 7; ctx.stroke(ringPaths[k]); }
          ctx.globalAlpha = a; ctx.lineWidth = 2; ctx.stroke(ringPaths[k]);
        });
      }
      // The light: one stroke per streak, faded from its head back by a
      // conic gradient around the center, so it bends with the ring.
      ctx.globalCompositeOperation = colors.dark ? "lighter" : "source-over";
      rings.forEach((ring, k) => {
        const n = ring.pts.length / 2;
        for (const head of ring.heads) {
          const hk = Math.round(head / 2), tk = Math.round((head - tail) / 2);
          ctx.beginPath();
          for (let i = tk; i <= hk; i++) {
            const m = ((i % n) + n) % n;
            if (i === tk) ctx.moveTo(ring.pts[m * 2], ring.pts[m * 2 + 1]); else ctx.lineTo(ring.pts[m * 2], ring.pts[m * 2 + 1]);
          }
          const hm = ((hk % n) + n) % n, tm = ((tk % n) + n) % n;
          const ah = Math.atan2(ring.pts[hm * 2 + 1] - cy, ring.pts[hm * 2] - cx);
          const at = Math.atan2(ring.pts[tm * 2 + 1] - cy, ring.pts[tm * 2] - cx);
          const span = (((ah - at) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
          const g = ctx.createConicGradient(at, cx, cy);
          const s = Math.max(0.002, span / (Math.PI * 2));
          // Light held by the stall turns red until its ring turns again.
          const held = stallAt >= 0 && !(releaseAt >= 0 && t - releaseAt >= k * WAVE);
          const c = held ? colors.bad : colors.on;
          g.addColorStop(0, c + "00");
          g.addColorStop(s * 0.6, c + "40");
          g.addColorStop(s, c);
          g.addColorStop(Math.min(1, s + 0.001), c + "00");
          ctx.strokeStyle = g;
          const a = 0.55 + 0.05 * k;
          if (colors.dark) { ctx.globalAlpha = a * 0.16; ctx.lineWidth = 6; ctx.stroke(); }
          ctx.globalAlpha = a; ctx.lineWidth = 2; ctx.stroke();
        }
      });
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
      for (const p of [port.current!, portInline.current!]) { if (stalled()) p.dataset.jam = ""; else delete p.dataset.jam; }
      const held = stalled() ? Math.min(HOLD, Math.floor((t - stallAt) / STEP) + 1) : 0;
      if (held && held !== shown) {
        shown = held;
        readout.current!.dataset.on = "";
        // Wide: the lone center port hands over to the row's port.
        if (!narrow) port.current!.style.display = "none";
        flipText(count.current!, `${Math.round(held * BUDGET)} ms`);
        if (held >= 2) cause.current!.dataset.on = "";
      }
      if (!stalled()) shown = 0;
    };

    const mo = new MutationObserver(() => { readColors(); draw(); });
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    const ro = new ResizeObserver(() => { measure(); draw(); });
    ro.observe(r);

    if (still) {
      t = FIRST + (HOLD - 0.5) * STEP; stallAt = FIRST;
      draw();
      return () => { mo.disconnect(); ro.disconnect(); };
    }

    let raf = 0, last = 0, visible = true;
    const frame = (now: number) => {
      const dt = last ? Math.min(now - last, 50) : 0;
      last = now;
      step(dt); draw();
      raf = visible ? requestAnimationFrame(frame) : 0;
    };
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible && !raf) { last = 0; raf = requestAnimationFrame(frame); }
    });
    io.observe(r);
    raf = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(raf); io.disconnect(); mo.disconnect(); ro.disconnect(); };
  }, []);

  return (
    <figure
      className="hero-signal hero-ripple"
      data-signal="pass"
      aria-label={`Light circling rings around a port. When ${SECTION} stalls for 83 milliseconds, caused by ${CAUSE.toLowerCase()}, the rings stop and a red pulse ripples outward.`}
    >
      <div className="ripple-rail" ref={rail} data-signal-tag aria-hidden="true">
        <span className="ripple-y" data-signal-y />
        <svg className="route-grooves ripple-grooves" ref={svg}>
          {["groove-rim", "groove", "groove-catch"].map((c, i) => (
            <path key={c} className={c} ref={(el) => { if (el) grooves.current[i] = el; }} />
          ))}
        </svg>
        <canvas className="harness-light" ref={canvas} />
        <span className="packets-port ripple-port" ref={port} style={{ "--x": 0.5 } as CSSProperties} />
        <span className="ripple-readout" ref={readout}>
          {/* One row centered on the rings: the section, the port, the count and the cause. */}
          <span className="ripple-side"><span className="route-tag harness-name">{SECTION}</span></span>
          <span className="packets-port ripple-port-inline" ref={portInline} />
          <span className="ripple-side">
            <span className="packets-badge route-badge"><span className="packets-count num" ref={count} /></span>
            <span className="route-cause" ref={cause}>{CAUSE}</span>
          </span>
        </span>
      </div>
    </figure>
  );
}
