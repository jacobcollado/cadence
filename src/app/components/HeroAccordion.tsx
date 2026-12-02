import { useLayoutEffect, useRef, type CSSProperties } from "react";
import { flipText, introPlayed, reducedMotion } from "../../shared/motion";

// The hero's visual: one line of the page's groove, and the stall happens to
// the line itself. A single groove crosses the hero with one port housing
// about two-thirds along, and soft light drifts through it. Then Gallery
// stalls: the light stops at the port and the groove behind it folds into
// tight switchbacks, like a cable bunching up, one more fold each refresh,
// rising taller as the counter beside the port climbs to 83 ms, the folds
// glowing red with the trapped light. The section and the cause seat on the
// housing. Then the port clears: the line springs straight with a short
// damped wobble, and the red light rushes out through the port and dims as
// it drifts on. The stall comes back every so often, so the
// picture stays alive.
//
// SignalLine finds this by data-signal="pass": the page's line runs into
// the rail's left edge and on from its right, at the rail's middle, where
// this line starts and ends.
//
// Still (reduced motion): the stall, held at its last refresh.

const SECTION = "Gallery";
const CAUSE = "Forced layout";
const SPEED = 0.2;     // px per ms: a slow drift
const PITCH = 280;     // px between streaks
const TAIL = 240;      // a streak's length
const FIRST = 2200;    // ms before the first stall
const AGAIN = 7000;    // ms of steady flow between stalls
const STEP = 240;      // ms per refresh while stalled (five of them, to 83 ms)
const HOLD = 5;
const SETTLE = 900;    // ms for the line to spring straight
const BUDGET = 1000 / 60;
const R = 12;          // corner radius, as the page's line
const PW = 16;         // port housing width

type Streak = { x: number; hot?: boolean };



/** An orthogonal route with rounded corners. */
function route(pts: [number, number][]): string {
  let d = `M${pts[0][0]} ${pts[0][1]}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const [px, py] = pts[i - 1], [x, y] = pts[i], [nx, ny] = pts[i + 1];
    const k = Math.min(R, Math.hypot(x - px, y - py) / 2, Math.hypot(nx - x, ny - y) / 2);
    if (k <= 0.01) { d += ` L${x} ${y}`; continue; }
    d += ` L${x - Math.sign(x - px) * k} ${y - Math.sign(y - py) * k} Q${x} ${y} ${x + Math.sign(nx - x) * k} ${y + Math.sign(ny - y) * k}`;
  }
  const last = pts[pts.length - 1];
  return `${d} L${last[0]} ${last[1]}`;
}

export function HeroAccordion() {
  const rail = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const grooves = useRef<SVGPathElement[]>([]);
  const svg = useRef<SVGSVGElement>(null);
  const port = useRef<HTMLSpanElement>(null);
  const readout = useRef<HTMLSpanElement>(null);
  const count = useRef<HTMLSpanElement>(null);
  const cause = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const r = rail.current!, cv = canvas.current!, ctx = cv.getContext("2d")!;
    const still = reducedMotion();
    const replay = !still && introPlayed();

    let W = 0, H = 0, yc = 0, px = 0, narrow = false;
    const measure = () => {
      W = r.offsetWidth; H = r.offsetHeight; yc = Math.round(H / 2);
      narrow = W < 600;
      px = Math.round(W * (narrow ? 0.62 : 0.66));
      const dpr = devicePixelRatio || 1;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      cv.style.width = `${W}px`; cv.style.height = `${H}px`;
      svg.current!.setAttribute("viewBox", `0 0 ${W} ${H}`);
      svg.current!.setAttribute("width", `${W}`); svg.current!.setAttribute("height", `${H}`);
      port.current!.style.left = `${px}px`; port.current!.style.top = `${yc}px`;
      const ro = readout.current!;
      ro.style.left = narrow ? `${Math.round(W / 2)}px` : `${px + PW / 2 + 16}px`;
      ro.style.top = narrow ? `${yc + 64}px` : `${yc - 16}px`;
    };
    measure();

    let colors = { on: "#35c77a", bad: "#d03b3b", dark: true };
    const readColors = () => {
      const cs = getComputedStyle(document.documentElement);
      colors = { on: cs.getPropertyValue("--signal").trim(), bad: cs.getPropertyValue("--bad").trim(), dark: document.documentElement.dataset.theme === "dark" };
    };
    readColors();

    // The flow, and the stall's state: "flow", "hold" (folding), "settle" (springing straight).
    let streaks: Streak[] = [];
    let t = 0, nextSpawn = 0;
    let phase: "flow" | "hold" | "settle" = "flow";
    let phaseAt = 0, nextStall = replay ? 1200 : FIRST, shown = 0;
    let folds = 0, width = 0, amp = 0, amp0 = 0; // the folds' count, span and height
    let stuck: Streak | null = null;

    // Fold geometry for a stall this far along (f: refreshes held, 0..5).
    const foldFor = (f: number) => {
      const p = narrow ? 18 : 24;
      return { folds: Math.max(1, Math.ceil(f)), width: 2 * p * f, amp: (narrow ? 10 : 14) + (narrow ? 6 : 9) * f };
    };

    const step = (dt: number) => {
      t += dt;
      // Streaks enter from the left on a steady beat.
      while (t >= nextSpawn) { streaks.push({ x: SPEED * (t - nextSpawn) }); nextSpawn += PITCH / SPEED; }
      const stop = px - PW / 2;
      if (phase === "flow" && t >= nextStall) {
        const q = streaks.find((s) => s.x < stop && s.x + SPEED * dt >= stop);
        if (q) { stuck = q; q.x = stop; phase = "hold"; phaseAt = t; }
      }
      if (phase === "hold") {
        const f = Math.min(HOLD, (t - phaseAt) / STEP);
        ({ folds, width, amp } = foldFor(f));
        if (f >= HOLD) { phase = "settle"; phaseAt = t; amp0 = amp; stuck = null; }
      } else if (phase === "settle") {
        // A damped spring: the folds flatten with a short wobble.
        const s = (t - phaseAt) / 1000;
        amp = amp0 * Math.exp(-6 * s) * Math.cos(15 * s);
        if (t - phaseAt >= SETTLE) { phase = "flow"; folds = 0; width = 0; amp = 0; nextStall = t + AGAIN; }
      }
      // Move, front to back. Behind a stuck streak, light queues and heats up.
      streaks.sort((a, b) => b.x - a.x);
      let ahead: Streak | null = null;
      for (const q of streaks) {
        if (q === stuck) { q.hot = true; ahead = q; continue; }
        const rush = phase === "settle" && q.hot ? 1 + 2 * Math.exp(-((t - phaseAt) / 1000) * 3) : 1;
        let x = q.x + SPEED * rush * dt;
        if (ahead && phase === "hold") x = Math.min(x, ahead.x - 18);
        if (phase === "hold" && x > stop - width - TAIL * 1.5 && x <= stop) q.hot = true;
        q.x = Math.max(q.x, x);
        ahead = q;
      }
      streaks = streaks.filter((q) => q.x - TAIL < W + 40);
    };

    // The groove's shape: straight, or folded into switchbacks just before the port.
    const shape = () => {
      const end = px - PW / 2 - 6;
      if (!folds || Math.abs(amp) < 0.25) return `M0 ${yc} H${W}`;
      const cols = folds * 2, p = width / cols, xs = end - width;
      const pts: [number, number][] = [[0, yc], [xs, yc]];
      for (let k = 0; k < cols; k++) {
        const y = yc + (k % 2 === 0 ? -amp : amp);
        pts.push([xs + k * p, y], [xs + (k + 1) * p, y]);
      }
      pts.push([end, yc], [W, yc]);
      return route(pts);
    };

    const draw = () => {
      const d = shape();
      for (const g of grooves.current) g.setAttribute("d", d);
      const dpr = devicePixelRatio || 1;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      ctx.globalCompositeOperation = colors.dark ? "lighter" : "source-over";
      ctx.lineCap = "butt";
      const end = px - PW / 2 - 6, xs = end - width;
      const folded = folds > 0 && Math.abs(amp) >= 0.25;
      // Light along the straight run; where the line is folded, the folds carry it instead.
      ctx.save();
      if (folded) { ctx.beginPath(); ctx.rect(0, 0, xs, H); ctx.rect(end, 0, W - end, H); ctx.clip(); }
      for (const q of streaks) {
        const x0 = q.x - TAIL, x1 = q.x;
        if (x1 < 0 || x0 > W) continue;
        // Light that was held stays red, as a freeze does everywhere on the
        // page, and dims to the flow's strength as it drifts off.
        const cool = q.hot ? Math.max(0, Math.min(1, (q.x - px) / 300)) : 1;
        const edge = Math.max(0, Math.min(1, q.x / 60, (W + TAIL * 0.6 - q.x) / (TAIL * 0.6 + 40)));
        const color = q.hot ? colors.bad : colors.on;
        const a = (q.hot ? 1 - 0.3 * cool : 0.7) * edge;
        if (a < 0.01) continue;
        const grad = ctx.createLinearGradient(x0, 0, x1, 0);
        grad.addColorStop(0, color + "00"); grad.addColorStop(0.6, color + "40"); grad.addColorStop(1, color);
        ctx.strokeStyle = grad;
        ctx.beginPath(); ctx.moveTo(Math.max(0, x0), yc); ctx.lineTo(Math.min(W, x1), yc);
        if (colors.dark) { ctx.globalAlpha = a * 0.14; ctx.lineWidth = 6; ctx.stroke(); }
        ctx.globalAlpha = a; ctx.lineWidth = 2; ctx.stroke();
      }
      ctx.restore();
      // The folds glow red with the trapped light, fading as they spring straight.
      if (folded) {
        const heat = phase === "hold" ? Math.min(1, (t - phaseAt) / (STEP * 1.5)) : Math.max(0, 1 - (t - phaseAt) / SETTLE);
        const path = new Path2D(d);
        ctx.save();
        ctx.beginPath(); ctx.rect(xs - R, 0, end - xs + R, H); ctx.clip();
        ctx.strokeStyle = colors.bad;
        if (colors.dark) { ctx.globalAlpha = heat * 0.25; ctx.lineWidth = 7; ctx.stroke(path); }
        ctx.globalAlpha = heat; ctx.lineWidth = 2; ctx.stroke(path);
        ctx.restore();
      }
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
      // The port's pin and the readout.
      if (phase === "hold") port.current!.dataset.jam = ""; else delete port.current!.dataset.jam;
      const held = phase === "hold" ? Math.min(HOLD, Math.floor((t - phaseAt) / STEP) + 1) : 0;
      if (held && held !== shown) {
        shown = held;
        readout.current!.dataset.on = "";
        flipText(count.current!, `${Math.round(held * BUDGET)} ms`);
        if (held >= 2) cause.current!.dataset.on = "";
      }
      if (phase === "flow") shown = 0;
    };

    // Already flowing when it appears: the light is run ahead to fill the
    // line (with no stall), then the clock restarts from now.
    const stallAt = nextStall;
    nextStall = Infinity;
    const pre = (W + TAIL) / SPEED;
    for (let n = 0; n * 16 < pre; n++) step(16);
    nextSpawn -= t; t = 0;
    nextStall = stallAt;

    const mo = new MutationObserver(() => { readColors(); draw(); });
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    const ro = new ResizeObserver(() => { measure(); draw(); });
    ro.observe(r);

    if (still) {
      // The stall, held at its last refresh.
      phase = "hold"; phaseAt = t - (HOLD - 0.5) * STEP;
      stuck = streaks.find((s) => s.x < px) ?? null;
      if (stuck) stuck.x = px - PW / 2;
      step(0);
      draw();
      return () => { mo.disconnect(); ro.disconnect(); };
    }

    let raf = 0, last = 0, visible = true;
    const frame = (now: number) => {
      const dt = last ? Math.min(now - last, 50) : 0;
      last = now;
      step(dt);
      draw();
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
      className="hero-signal hero-accordion"
      data-signal="pass"
      aria-label={`One line of light running through a page. When ${SECTION} stalls for 83 milliseconds, caused by ${CAUSE.toLowerCase()}, the line behind it folds up until the stall clears.`}
    >
      <div className="accordion-rail" ref={rail} data-signal-tag data-signal-y aria-hidden="true">
        <svg className="route-grooves accordion-groove" ref={svg}>
          {["groove-rim", "groove", "groove-catch"].map((c, i) => (
            <path key={c} className={c} ref={(el) => { if (el) grooves.current[i] = el; }} />
          ))}
        </svg>
        <canvas className="harness-light" ref={canvas} />
        <span className="packets-port accordion-port" ref={port} style={{ "--x": 0.66 } as CSSProperties} />
        <span className="accordion-readout" ref={readout}>
          <span className="route-tag harness-name">{SECTION}</span>
          <span className="packets-badge route-badge"><span className="packets-count num" ref={count} /></span>
          <span className="route-cause" ref={cause}>{CAUSE}</span>
        </span>
      </div>
    </figure>
  );
}
