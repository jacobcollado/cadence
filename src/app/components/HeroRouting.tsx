import { useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { flipText, introStill } from "../../shared/motion";

// The hero's visual is the signal line routed through a page. The page's
// line comes in from the left and fans out into one groove per section,
// each threaded through its name tag and into its own port housing, then the
// branches gather back into one line on the right and run on down the page.
// Frames run down every branch as pulses of green light at the page's
// cadence. Once, Gallery's port jams: its pin lights red, a badge above it
// counts the hold a refresh at a time to 83 ms, the cause seats beside it,
// and Gallery's pulses bunch up behind the port while the other sections
// flow on. Then the jam clears, the stuck pulse (red now) goes through, and
// the backlog flows out. The readout stays.
//
// SignalLine finds this by data-signal="pass": the page's line runs into
// the rail's left edge and on from its right, at the rail's middle, where
// this picture's own trunk starts and ends.
//
// Still (reduced motion, or the intro already played): the jam, held.

const SECTIONS = ["Hero", "Gallery", "Pricing", "Footer"];
const BAD = 1;
const CAUSE = "Forced layout";

const BEAT = 150;     // ms between pulses on a branch: one refresh, slowed
const LEN = 10;       // a pulse's diameter, px
const FADE = 28;      // px over which a pulse fades in after its tag and out before the merge
const GAP = 26;       // head-to-head spacing when pulses bunch up
const JAM_AT = 1500;  // ms into the flow before Gallery's port jams
const STEP = 200;     // ms per refresh while stuck (five of them, to 83 ms)
const HOLD = 5;
const START = 700;    // ms, as the drawing-in reaches the ports
const BUDGET = 1000 / 60;
const R = 12;         // corner radius, as the page's line
const PW = 16;        // port housing width

type Pulse = { x: number; el?: HTMLSpanElement; red?: boolean };
type Geo = { w: number; h: number; ys: number[]; yc: number; fork: number; tagL: number; tagR: number[]; port: number; merge: number };

/** An orthogonal route with rounded corners. */
function route(pts: [number, number][]): string {
  let d = `M${pts[0][0]} ${pts[0][1]}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const [px, py] = pts[i - 1], [x, y] = pts[i], [nx, ny] = pts[i + 1];
    const k = Math.min(R, Math.hypot(x - px, y - py) / 2, Math.hypot(nx - x, ny - y) / 2);
    if (k === 0) { d += ` L${x} ${y}`; continue; }
    d += ` L${x - Math.sign(x - px) * k} ${y - Math.sign(y - py) * k} Q${x} ${y} ${x + Math.sign(nx - x) * k} ${y + Math.sign(ny - y) * k}`;
  }
  const last = pts[pts.length - 1];
  return `${d} L${last[0]} ${last[1]}`;
}

export function HeroRouting() {
  const rail = useRef<HTMLDivElement>(null);
  const layer = useRef<HTMLDivElement>(null);
  const tags = useRef<(HTMLSpanElement | null)[]>([]);
  const badge = useRef<HTMLSpanElement>(null);
  const count = useRef<HTMLSpanElement>(null);
  const cause = useRef<HTMLSpanElement>(null);
  const ports = useRef<(HTMLSpanElement | null)[]>([]);
  const [geo, setGeo] = useState<Geo | null>(null);
  const geoRef = useRef<Geo | null>(null);

  // Layout: branch heights from the rail's own height, tags' right edges
  // measured, the ports a little past the middle, the merge near the end.
  useLayoutEffect(() => {
    const r = rail.current!;
    const measure = () => {
      const w = r.offsetWidth, h = r.offsetHeight;
      const narrow = w < 600;
      const gap = narrow ? 44 : 56;
      const yc = Math.round(h / 2);
      const ys = SECTIONS.map((_, i) => Math.round(yc + (i - (SECTIONS.length - 1) / 2) * gap));
      const fork = narrow ? 20 : 40;
      const tagL = fork + (narrow ? 20 : 32);
      const tagR = tags.current.map((t) => tagL + (t?.offsetWidth ?? 0));
      const port = Math.round(w * (narrow ? 0.6 : 0.58));
      const merge = w - fork;
      const g = { w, h, ys, yc, fork, tagL, tagR, port, merge };
      geoRef.current = g;
      setGeo(g);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(r);
    document.fonts?.ready.then(measure);
    return () => ro.disconnect();
  }, []);

  // The flow: pulses per branch, from the tag to the merge.
  useLayoutEffect(() => {
    if (!geo) return;
    const lay = layer.current!, b = badge.current!, c = count.current!, k = cause.current!;
    const still = introStill();
    const lanes: Pulse[][] = SECTIONS.map(() => []);
    // Each branch keeps the same beat, offset so the band shimmers rather than marches.
    const next = SECTIONS.map((_, i) => (i * BEAT) / SECTIONS.length);
    let t = 0;
    let jam = null as { pulse: Pulse; at: number } | null;
    let jammed = false, shown = 0;

    const step = (dt: number) => {
      const g = geoRef.current!;
      const pitch = Math.max(44, Math.round(g.w / 20));
      const v = pitch / BEAT;
      const stopAt = g.port - PW / 2;
      t += dt;
      lanes.forEach((lane, i) => {
        const start = g.tagR[i];
        while (t >= next[i]) { lane.push({ x: start + v * (t - next[i]) }); next[i] += BEAT; }
        let ahead: Pulse | null = null;
        for (const q of lane) { // oldest (furthest) first
          if (jam?.pulse === q) { ahead = q; continue; }
          let x = q.x + v * dt;
          if (ahead) x = Math.min(x, ahead.x - GAP);
          if (i === BAD && !jammed && t >= JAM_AT && q.x < stopAt && x >= stopAt) {
            x = stopAt; q.red = true; jam = { pulse: q, at: t }; jammed = true;
          }
          q.x = Math.max(q.x, x);
          ahead = q;
        }
        // Gone once they reach the merge's corner.
        while (lane.length && lane[0].x - LEN > g.merge - R) { lane[0].el?.remove(); lane.shift(); }
      });
      if (jam && t - jam.at >= HOLD * STEP) jam = null;
    };

    const render = () => {
      const g = geoRef.current!;
      lanes.forEach((lane, i) => {
        for (const q of lane) {
          if (!q.el) { q.el = document.createElement("span"); q.el.className = "packet"; lay.appendChild(q.el); }
          // Each pulse starts at its tag and runs out under the merge's corner.
          // Each pulse rises out of its tag and sinks before the merge's corner.
          const x0 = q.x - LEN;
          const fin = (x0 - g.tagR[i]) / FADE, fout = (g.merge - R - q.x) / FADE;
          q.el.style.transform = `translate(${x0.toFixed(1)}px, ${g.ys[i]}px)`;
          q.el.style.opacity = Math.max(0, Math.min(1, fin, fout)).toFixed(2);
          if (q.red && !q.el.dataset.red) q.el.dataset.red = "";
        }
      });
      const p = ports.current[BAD];
      if (jam) p?.setAttribute("data-jam", ""); else p?.removeAttribute("data-jam");
      const held = jam ? Math.min(HOLD, Math.floor((t - jam.at) / STEP) + 1) : 0;
      if (held && held !== shown) {
        shown = held;
        b.dataset.on = "";
        flipText(c, `${Math.round(held * BUDGET)} ms`);
        if (held >= 2) k.dataset.on = "";
      }
    };

    lay.replaceChildren();
    if (still) {
      for (let n = 0; n < 2000 && !(jam && t - jam.at >= (HOLD - 0.5) * STEP); n++) step(16);
      render();
      return;
    }

    let raf = 0, last = 0, visible = true, started = false;
    const frame = (now: number) => {
      const dt = last ? Math.min(now - last, 50) : 0;
      last = now;
      step(dt);
      render();
      raf = visible ? requestAnimationFrame(frame) : 0;
    };
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible && started && !raf) { last = 0; raf = requestAnimationFrame(frame); }
    });
    io.observe(rail.current!);
    const timer = window.setTimeout(() => { started = true; if (visible) raf = requestAnimationFrame(frame); }, START);
    return () => { clearTimeout(timer); cancelAnimationFrame(raf); io.disconnect(); };
    // The flow restarts only when the layout first arrives; later resizes
    // are read from geoRef as it runs.
  }, [geo !== null]); // eslint-disable-line react-hooks/exhaustive-deps

  // The grooves: the trunk in, the fork, each branch to its tag, on from the
  // tag through its port to the merge, and the trunk out. One path, so
  // where branches share the spine the groove isn't drawn twice.
  let d = "";
  if (geo) {
    const { w, ys, yc, fork, tagL, tagR, merge } = geo;
    d = ys.map((y, i) =>
      route([[0, yc], [fork, yc], [fork, y], [tagL, y]]) + " " +
      route([[tagR[i], y], [merge, y], [merge, yc], [w, yc]]),
    ).join(" ");
  }

  return (
    <figure
      className="hero-signal hero-routing"
      data-signal="pass"
      data-ready={geo ? "" : undefined}
      aria-label={`Frames running through each section of a page as pulses. Gallery's stick for 83 milliseconds, caused by ${CAUSE.toLowerCase()}, while the other sections flow on.`}
    >
      <div className="route-rail" ref={rail} data-signal-tag data-signal-y aria-hidden="true">
        {geo && (
          <svg className="route-grooves" width={geo.w} height={geo.h} viewBox={`0 0 ${geo.w} ${geo.h}`}>
            <path className="groove-rim" d={d} />
            <path className="groove" d={d} />
            <path className="groove-catch" d={d} />
          </svg>
        )}
        <div className="packets-layer" ref={layer} />
        {SECTIONS.map((name, i) => (
          <span
            key={name}
            className="route-tag"
            ref={(el) => { tags.current[i] = el; }}
            data-bad={i === BAD || undefined}
            style={geo ? { left: geo.tagL, top: geo.ys[i], "--x": geo.tagL / geo.w } as CSSProperties : undefined}
          >
            {name}
          </span>
        ))}
        {SECTIONS.map((name, i) => (
          <span
            key={name}
            className="packets-port route-port"
            ref={(el) => { ports.current[i] = el; }}
            style={geo ? { left: geo.port, top: geo.ys[i], "--x": geo.port / geo.w } as CSSProperties : undefined}
          />
        ))}
        {/* The readout: above Gallery's port, in the space between it and the branch above. */}
        <span className="route-readout" style={geo ? { left: geo.port, top: geo.ys[BAD] - (geo.ys[1] - geo.ys[0]) / 2 } : undefined}>
          <span className="packets-badge route-badge" ref={badge}><span className="packets-count num" ref={count} /></span>
          <span className="route-cause" ref={cause}>{CAUSE}</span>
        </span>
      </div>
    </figure>
  );
}
