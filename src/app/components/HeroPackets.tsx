import { useLayoutEffect, useRef, type CSSProperties } from "react";
import { flipText, introStill } from "../../shared/motion";

// The hero's visual is the signal line itself. Its groove crosses the hero,
// and each frame is a pulse of green light running along it at the page's
// cadence, evenly spaced. Partway across sits a port housing. Once, one
// pulse sticks in it: the housing lights red and a badge on it counts the
// hold a refresh at a time, 17, 33, 50, 67, 83 ms, while the pulses behind
// bunch up against it. Then the jam clears, the stuck pulse (red now) goes
// through, and the backlog flows on, still bunched, into the line's next
// leg. After that the flow stays steady.
//
// SignalLine finds this by data-signal="pass": the page's line runs into the
// rail's left edge and on from its right, and the rail draws its own stretch
// of groove, so the pulses run inside it.
//
// Still (reduced motion, or the intro already played): the jam, held.

const BEAT = 140;     // ms between pulses: one refresh, slowed so it's felt
const LEN = 22;       // a pulse's length, px
const GAP = 28;       // head-to-head spacing when pulses bunch up
const JAM_AT = 1700;  // ms into the flow before a pulse sticks
const STEP = 200;     // ms per refresh while stuck (five of them, to 83 ms)
const HOLD = 5;
const START = 900;    // ms, once the page's line has reached the rail
const PORT = 0.62;    // where the housing sits, as a fraction of the rail
const BUDGET = 1000 / 60;

type Pulse = { id: number; x: number; el?: HTMLSpanElement; red?: boolean };

export function HeroPackets() {
  const rail = useRef<HTMLDivElement>(null);
  const layer = useRef<HTMLDivElement>(null);
  const port = useRef<HTMLSpanElement>(null);
  const badge = useRef<HTMLSpanElement>(null);
  const count = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const r = rail.current!, lay = layer.current!, p = port.current!, b = badge.current!, c = count.current!;
    const still = introStill();
    let W = r.offsetWidth;
    // Pulses travel one spacing per beat; the spacing scales with the rail,
    // so a phone shows fewer, not tinier, pulses.
    let pitch = Math.max(48, Math.round(W / 18));
    let v = pitch / BEAT;
    let stopAt = p.offsetLeft; // where a stuck pulse's head rests

    let pulses: Pulse[] = [];
    let id = 0, t = 0, nextSpawn = 0;
    let jam = null as { pulse: Pulse; at: number } | null;
    let jammed = false; // the jam has happened (only once)
    let shown = -1;

    const step = (dt: number) => {
      t += dt;
      while (t >= nextSpawn) { pulses.push({ id: id++, x: v * (t - nextSpawn) }); nextSpawn += BEAT; }
      // Front to back, so each pulse knows the one ahead of it.
      pulses.sort((a, z) => z.x - a.x);
      let ahead: Pulse | null = null;
      for (const q of pulses) {
        if (jam?.pulse === q) { ahead = q; continue; }
        let x = q.x + v * dt;
        if (ahead) x = Math.min(x, ahead.x - GAP);
        // The first pulse to reach the port after JAM_AT sticks there.
        if (!jammed && t >= JAM_AT && q.x < stopAt && x >= stopAt) {
          x = stopAt; q.red = true; jam = { pulse: q, at: t }; jammed = true;
        }
        q.x = Math.max(q.x, x);
        ahead = q;
      }
      if (jam && t - jam.at >= HOLD * STEP) jam = null;
      pulses = pulses.filter((q) => q.x - LEN < W + 8 || (q.el?.remove(), false));
    };

    const render = () => {
      for (const q of pulses) {
        if (!q.el) { q.el = document.createElement("span"); q.el.className = "packet"; lay.appendChild(q.el); }
        q.el.style.transform = `translateX(${(q.x - LEN).toFixed(1)}px)`;
        if (q.red && !q.el.dataset.red) q.el.dataset.red = "";
      }
      const held = jam ? Math.min(HOLD, Math.floor((t - jam.at) / STEP) + 1) : 0;
      if (jam) p.dataset.jam = ""; else delete p.dataset.jam;
      if (held && held !== shown) {
        shown = held;
        b.dataset.on = "";
        flipText(c, `${Math.round(held * BUDGET)} ms`);
      }
    };

    const measure = () => {
      W = r.offsetWidth;
      pitch = Math.max(48, Math.round(W / 18));
      v = pitch / BEAT;
      stopAt = p.offsetLeft;
    };
    const ro = new ResizeObserver(measure);
    ro.observe(r);

    if (still) {
      // Run the flow up to the jam's last refresh and hold it there.
      for (let k = 0; k < 2000 && !(jam && t - jam.at >= (HOLD - 0.5) * STEP); k++) step(16);
      render();
      return () => ro.disconnect();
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
    io.observe(r);
    const timer = window.setTimeout(() => { started = true; r.dataset.on = ""; if (visible) raf = requestAnimationFrame(frame); }, START);
    return () => { clearTimeout(timer); cancelAnimationFrame(raf); io.disconnect(); ro.disconnect(); };
  }, []);

  return (
    <figure
      className="hero-signal hero-packets"
      data-signal="pass"
      aria-label="Frames as pulses along the signal line, evenly spaced, until one sticks in a port for 83 milliseconds and the rest bunch up behind it."
    >
      <div className="packets-rail" ref={rail} data-signal-tag data-signal-y aria-hidden="true" style={{ "--port": PORT } as CSSProperties}>
        <span className="packets-groove"><span className="pg-rim" /><span className="pg-floor" /><span className="pg-catch" /></span>
        <div className="packets-layer" ref={layer} />
        <span className="packets-port" ref={port}>
          <span className="packets-badge" ref={badge}><span className="packets-count num" ref={count} /></span>
        </span>
      </div>
    </figure>
  );
}
