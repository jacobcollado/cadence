import { useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { flipText, introPlayed, reducedMotion } from "../../shared/motion";

// The hero's visual: the signal line as a light harness. The page's line
// comes in from the left and splits into a small bundle of grooves that
// crosses the hero, stepping down at right angles with every groove turning
// just after its neighbor, through one connector housing clamped across the
// bundle, then back up, gathering into the single line that runs on down
// the page. Light streams through every groove as soft streaks, brightest at
// the head and fading behind, so a groove looks lit from inside as one
// passes. Once, one groove (Gallery) jams at the connector: its light stops
// and turns red, the streaks behind run into it and pool there, brighter
// the longer it holds, its pin glows, and a readout on the connector names
// the section, counts the hold to 83 ms and seats the cause. Then the pooled
// light surges through and the bundle streams on.
//
// SignalLine finds this by data-signal="pass": the page's line runs into
// the rail's left edge and on from its right, at the rail's middle, where
// this picture's own trunk starts and ends.
//
// Still (reduced motion, or the intro already played): the jam, held.

const SECTION = "Gallery";
const CAUSE = "Forced layout";
const SPEED = 0.2;    // px per ms: a slow, steady drift, not a rush
const JAM_AT = 2600;  // ms into the flow before the jam
const STEP = 200;     // ms per refresh while stuck (five of them, to 83 ms)
const HOLD = 5;
const START = 800;    // ms, as the drawing-in passes the connector
const BUDGET = 1000 / 60;
const R = 12;         // corner radius, as the page's line

type Lane = { pts: Float32Array; from: number; to: number; stop: number; alpha: number };
type Geo = { w: number; h: number; n: number; s: number; yc: number; yB: number; cx: number; lanes: Lane[]; jam: number; d: string; pitch: number; tail: number };
type Streak = { at: number; red?: boolean };

function route(pts: [number, number][]): string {
  let d = `M${pts[0][0]} ${pts[0][1]}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const [px, py] = pts[i - 1], [x, y] = pts[i], [nx, ny] = pts[i + 1];
    const k = Math.min(R, Math.hypot(x - px, y - py) / 2, Math.hypot(nx - x, ny - y) / 2);
    if (k <= 0) { d += ` L${x} ${y}`; continue; }
    d += ` L${x - Math.sign(x - px) * k} ${y - Math.sign(y - py) * k} Q${x} ${y} ${x + Math.sign(nx - x) * k} ${y + Math.sign(ny - y) * k}`;
  }
  const last = pts[pts.length - 1];
  return `${d} L${last[0]} ${last[1]}`;
}

/** The bundle's layout for a rail of this size. */
function layout(w: number, h: number): Geo {
  const narrow = w < 600;
  const bleed = innerWidth < 720;
  const n = narrow ? 5 : 6;
  const s = narrow ? 14 : 20;
  const half = ((n - 1) / 2) * s;
  const yc = Math.round(h / 2);
  const drop = narrow ? 72 : 120;
  const yA = yc - drop / 2, yB = yc + drop / 2;
  const f = bleed ? -R : narrow ? 16 : 32, g = w - f;
  const b1 = Math.round(w * (narrow ? 0.14 : 0.18)), b2 = Math.round(w * (narrow ? 0.86 : 0.82)) - (n - 1) * s;
  const cx = Math.round((b1 + (n - 1) * s + b2) / 2);
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "path");
  const lanes: Lane[] = [];
  const ds: string[] = [];
  const mid = (n - 1) / 2;
  for (let i = 0; i < n; i++) {
    const o = i * s - half;
    const top = yA + o, bot = yB + o;
    // Down: the top groove is on the outside of the turn, so it turns last;
    // up again: the bottom groove is outside, so it turns last.
    const down = b1 + (n - 1 - i) * s, up = b2 + i * s;
    // Full bleed (phones, where the page's line is off): every groove runs
    // straight off the screen's edges instead of gathering into a trunk.
    const d = bleed
      ? route([[0, top], [down, top], [down, bot], [up, bot], [up, top], [w, top]])
      : route([[0, yc], [f, yc], [f, top], [down, top], [down, bot], [up, bot], [up, top], [g, top], [g, yc], [w, yc]]);
    ds.push(d);
    svg.setAttribute("d", d);
    const len = svg.getTotalLength();
    // Sampled every 2px, so a streak's shape is a lookup, not a path query.
    const count = Math.ceil(len / 2) + 1;
    const pts = new Float32Array(count * 2);
    let from = 0, to = len, stop = len;
    for (let k = 0; k < count; k++) {
      const at = Math.min(len, k * 2);
      const p = svg.getPointAtLength(at);
      pts[k * 2] = p.x; pts[k * 2 + 1] = p.y;
      if (!from && p.x > f + R && Math.abs(p.y - top) < 0.5) from = at;
      if (p.x < g - R && Math.abs(p.y - top) < 0.5 && at > from) to = at;
      if (stop === len && Math.abs(p.y - bot) < 0.5 && p.x >= cx - 12) stop = at;
    }
    lanes.push({ pts, from, to, stop, alpha: 0.7 - 0.25 * Math.abs(i - mid) / mid });
  }
  return { w, h, n, s, yc, yB, cx, lanes, jam: Math.floor(n / 2) - 1, d: ds.join(" "), pitch: narrow ? 200 : 280, tail: narrow ? 160 : 240 };
}

export function HeroHarness() {
  const rail = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const pin = useRef<HTMLSpanElement>(null);
  const badge = useRef<HTMLSpanElement>(null);
  const count = useRef<HTMLSpanElement>(null);
  const cause = useRef<HTMLSpanElement>(null);
  const [geo, setGeo] = useState<Geo | null>(null);
  const geoRef = useRef<Geo | null>(null);

  useLayoutEffect(() => {
    const r = rail.current!;
    const measure = () => {
      const g = layout(r.offsetWidth, r.offsetHeight);
      geoRef.current = g;
      setGeo(g);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(r);
    return () => ro.disconnect();
  }, []);

  useLayoutEffect(() => {
    if (!geo) return;
    const cv = canvas.current!, ctx = cv.getContext("2d")!;
    const b = badge.current!, c = count.current!, k = cause.current!, pn = pin.current!;
    // Only reduced motion holds it still. The flow is the picture, so it
    // runs on every visit; once the intro has played this session, it opens
    // past the jam, flowing, with the readout already showing.
    const still = reducedMotion();
    const replay = !still && introPlayed();

    let colors = { on: "#35c77a", bad: "#d03b3b", dark: true };
    const readColors = () => {
      const cs = getComputedStyle(document.documentElement);
      colors = { on: cs.getPropertyValue("--signal").trim(), bad: cs.getPropertyValue("--bad").trim(), dark: document.documentElement.dataset.theme === "dark" };
    };
    readColors();
    const mo = new MutationObserver(() => { readColors(); if (still) draw(); });
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

    const lanes: Streak[][] = geo.lanes.map(() => []);
    // Offset phases, so light streams rather than marches in step.
    const beat = geo.pitch / SPEED;
    const next = geo.lanes.map((_, i) => ((i * 0.618) % 1) * beat);
    let t = 0, shown = 0, jammed = false;
    // Already flowing when it appears: the light is run ahead until it fills
    // the bundle, and the jam is timed from after that.
    const pre = Math.max(...geo.lanes.map((L) => L.to - L.from)) / SPEED;
    let jam = null as { s: Streak; at: number } | null;

    const step = (dt: number) => {
      const g = geoRef.current!;
      const gap = 18; // how close a streak's head runs up behind a stopped one: close, so the light pools
      t += dt;
      lanes.forEach((lane, i) => {
        const L = g.lanes[i];
        while (t >= next[i]) { lane.push({ at: L.from + SPEED * (t - next[i]) }); next[i] += beat; }
        let ahead: Streak | null = null;
        for (const q of lane) {
          if (jam?.s === q) { ahead = q; continue; }
          let at = q.at + SPEED * dt;
          if (ahead) at = Math.min(at, ahead.at - gap);
          if (i === g.jam && !jammed && t - pre >= JAM_AT && q.at < L.stop && at >= L.stop) {
            at = L.stop; q.red = true; jam = { s: q, at: t }; jammed = true;
          }
          q.at = Math.max(q.at, at);
          ahead = q;
        }
        while (lane.length && lane[0].at - g.tail > L.to) lane.shift();
      });
      if (jam && t - jam.at >= HOLD * STEP) jam = null;
    };

    // One piece of a streak: the samples between two distances along a groove.
    const piece = (L: Lane, a: number, z: number) => {
      const k0 = Math.max(0, Math.floor(a / 2)), k1 = Math.min(L.pts.length / 2 - 1, Math.ceil(z / 2));
      if (k1 <= k0) return false;
      ctx.beginPath();
      ctx.moveTo(L.pts[k0 * 2], L.pts[k0 * 2 + 1]);
      for (let kk = k0 + 1; kk <= k1; kk++) ctx.lineTo(L.pts[kk * 2], L.pts[kk * 2 + 1]);
      return true;
    };

    const draw = () => {
      const g = geoRef.current!;
      const dpr = devicePixelRatio || 1;
      if (cv.width !== Math.round(g.w * dpr) || cv.height !== Math.round(g.h * dpr)) {
        cv.width = Math.round(g.w * dpr); cv.height = Math.round(g.h * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, g.w, g.h);
      // In the dark, light adds up, so pooled streaks glow brighter.
      ctx.globalCompositeOperation = colors.dark ? "lighter" : "source-over";
      // Butt ends: a streak fades out at its tail rather than ending in a cap.
      ctx.lineCap = "butt"; ctx.lineJoin = "round";
      lanes.forEach((lane, i) => {
        const L = g.lanes[i];
        for (const q of lane) {
          // Light backing up behind the jam takes its red, so the pool is
          // one color growing brighter, not green and red mixing.
          const backed = !!jam && i === g.jam && q.at <= jam.s.at && q.at >= jam.s.at - g.tail * 1.5;
          const color = q.red || backed ? colors.bad : colors.on;
          // One stroke per streak, faded from its head back by a gradient,
          // so it has no seams.
          const lo = Math.max(q.at - g.tail, L.from), hi = Math.min(q.at, L.to);
          if (hi - lo < 2 || !piece(L, lo, hi)) continue;
          const kh = Math.round(hi / 2), kt = Math.round((q.at - g.tail) / 2);
          const hx = L.pts[kh * 2], hy = L.pts[kh * 2 + 1];
          const tk = Math.max(0, Math.min(L.pts.length / 2 - 1, kt));
          const tx = L.pts[tk * 2], ty = L.pts[tk * 2 + 1];
          const grad = ctx.createLinearGradient(tx, ty, hx, hy);
          grad.addColorStop(0, color + "00");
          grad.addColorStop(0.6, color + "40");
          grad.addColorStop(1, color);
          // Fading in and out at the bundle's ends.
          const edge = Math.max(0, Math.min(1, (q.at - L.from) / 40, (L.to + g.tail * 0.5 - q.at) / (g.tail * 0.5 + 40)));
          const alpha = (q.red || backed ? 1 : L.alpha) * edge;
          ctx.strokeStyle = grad;
          if (colors.dark) { ctx.globalAlpha = alpha * 0.14; ctx.lineWidth = 6; ctx.stroke(); }
          ctx.globalAlpha = alpha; ctx.lineWidth = 2; ctx.stroke();
        }
      });
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
      if (jam) pn.dataset.on = ""; else delete pn.dataset.on;
      const held = jam ? Math.min(HOLD, Math.floor((t - jam.at) / STEP) + 1) : 0;
      if (held && held !== shown) {
        shown = held;
        b.dataset.on = "";
        flipText(c, `${Math.round(held * BUDGET)} ms`);
        if (held >= 2) k.dataset.on = "";
      }
    };

    for (let n = 0; n * 16 < pre; n++) step(16);
    if (still) {
      for (let n = 0; n < 4000 && !(jam && t - jam.at >= (HOLD - 0.5) * STEP); n++) step(16);
      draw();
      return () => mo.disconnect();
    }

    if (replay) {
      for (let n = 0; n < 4000 && !(jammed && !jam); n++) step(16);
      b.dataset.on = ""; k.dataset.on = "";
      flipText(c, `${Math.round(HOLD * BUDGET)} ms`);
      shown = HOLD;
    }

    let raf = 0, last = 0, visible = true, started = false;
    const frame = (now: number) => {
      const dt = last ? Math.min(now - last, 50) : 0;
      last = now;
      step(dt);
      draw();
      raf = visible ? requestAnimationFrame(frame) : 0;
    };
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible && started && !raf) { last = 0; raf = requestAnimationFrame(frame); }
    });
    io.observe(rail.current!);
    const timer = window.setTimeout(() => { started = true; if (visible) raf = requestAnimationFrame(frame); }, replay ? 0 : START);
    return () => { clearTimeout(timer); cancelAnimationFrame(raf); io.disconnect(); mo.disconnect(); };
  }, [geo !== null]); // eslint-disable-line react-hooks/exhaustive-deps

  const half = geo ? ((geo.n - 1) / 2) * geo.s : 0;
  const narrow = !!geo && geo.w < 600;
  return (
    <figure
      className="hero-signal hero-harness"
      data-signal="pass"
      aria-label={`Frames streaming as light through a bundle of grooves, one per section. ${SECTION}'s jams at the connector for 83 milliseconds, caused by ${CAUSE.toLowerCase()}, while the rest stream on.`}
    >
      <div className="harness-rail" ref={rail} data-signal-tag data-signal-y aria-hidden="true">
        {geo && (
          <svg className="route-grooves harness-grooves" width={geo.w} height={geo.h} viewBox={`0 0 ${geo.w} ${geo.h}`}>
            <path className="groove-rim" d={geo.d} />
            <path className="groove" d={geo.d} />
            <path className="groove-catch" d={geo.d} />
          </svg>
        )}
        <canvas className="harness-light" ref={canvas} style={geo ? { width: geo.w, height: geo.h } : undefined} />
        {/* The connector: one housing clamped across the bundle, a pin per groove. */}
        <span
          className="harness-port"
          style={geo ? { left: geo.cx, top: geo.yB - half - geo.s / 2, "--s": `${geo.s}px`, "--n": geo.n, "--x": geo.cx / geo.w } as CSSProperties : undefined}
        >
          <span className="harness-pins">
            <span className="harness-pin" ref={pin} style={geo ? { top: geo.jam * geo.s + geo.s / 2 - 1 } : undefined} />
          </span>
        </span>
        {/* The readout: above the connector; on phones, where the valley is
            too narrow for it, below the bundle. */}
        <span
          className="harness-readout"
          data-below={narrow || undefined}
          style={geo ? { left: geo.cx, top: narrow ? geo.yB + half + geo.s / 2 + 8 : geo.yB - half - geo.s / 2 - 12 } : undefined}
        >
          <span className="route-tag harness-name">{SECTION}</span>
          <span className="packets-badge route-badge" ref={badge}><span className="packets-count num" ref={count} /></span>
          <span className="route-cause" ref={cause}>{CAUSE}</span>
        </span>
      </div>
    </figure>
  );
}
