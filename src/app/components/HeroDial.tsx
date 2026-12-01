import { useEffect, useState, type CSSProperties } from "react";
import { introStill } from "../../shared/motion";
import { CountUp } from "./ui";

// The hero's visual: half a second of a scroll at 60 Hz, the same span as the
// frame timeline below, bent into a dial. A sunk ring holds 30 refreshes;
// frames are bars in the timeline's material and size, each over the
// refreshes it took, green on time. A sweep hand goes round once and the bars
// pop in as it passes; one frame holds for five refreshes and records red. Round the outside runs
// the time axis: a hairline per refresh, labeled every 100 ms. The hub is a
// two-row display: the frame rate, and the longest frame (83 ms) in red. The page's signal line drops into the ring from
// above (the copy sits to its left), marking zero, and leaves straight down
// from its bottom: one vertical axis through the dial.

const SLOTS = 30; // 500 ms of refreshes
const FREEZE_AT = 13, FREEZE = 5; // at the bottom, where its label reads upright
const FRAMES = (() => {
  const out: { at: number; n: number }[] = [];
  for (let at = 0; at < SLOTS; ) {
    const n = at === FREEZE_AT ? FREEZE : 1;
    out.push({ at, n });
    at += n;
  }
  return out;
})();
const FPS = Math.round((FRAMES.length / SLOTS) * 60);
const START = 600; // ms, once the signal line has reached the dial
const RECORD = 2400; // ms for the hand to go round

// Geometry, in the drawing's own units (about a pixel each on desktop).
const V = 270;
const R_IN = 152, R_OUT = 208; // the sunk ring: as deep as a timeline lane
const PAD = 6; // the bars' inset in the ring, as in a track
const R_TICK = R_OUT + 8; // the axis, just outside the ring
const R_LABEL = R_OUT + 34;
const RR = 4; // bar corners, as the timeline's
const ECHO = [R_LABEL + 40, R_LABEL + 96, R_LABEL + 164]; // the axis echoed outward
const ECHO_GAP = 10; // half the opening each echo ring leaves for the signal line
const GAP = 2; // px between bars, as the timeline's

const pt = (r: number, deg: number) => {
  const a = ((deg - 90) * Math.PI) / 180;
  return [+(r * Math.cos(a)).toFixed(2), +(r * Math.sin(a)).toFixed(2)] as const;
};
const deg = (slots: number) => (slots / SLOTS) * 360;
const RING = `M${R_OUT} 0A${R_OUT} ${R_OUT} 0 1 0 ${-R_OUT} 0A${R_OUT} ${R_OUT} 0 1 0 ${R_OUT} 0ZM${R_IN} 0A${R_IN} ${R_IN} 0 1 1 ${-R_IN} 0A${R_IN} ${R_IN} 0 1 1 ${R_IN} 0Z`;
// A frame as a round-cornered bar bent to the ring: the sector, inset by the
// gap and the corner radius, stroked at twice the radius with round joins.
const B_IN = R_IN + PAD, B_OUT = R_OUT - PAD;
const sector = (s0: number, s1: number) => {
  const r1 = B_IN + RR, r2 = B_OUT - RR;
  const ang = (px: number, r: number) => (px / r) * (180 / Math.PI);
  const a0 = deg(s0), a1 = deg(s1);
  const i1 = ang(GAP / 2 + RR, r1), i2 = ang(GAP / 2 + RR, r2);
  const [ax, ay] = pt(r2, a0 + i2), [bx, by] = pt(r2, a1 - i2), [cx, cy] = pt(r1, a1 - i1), [ex, ey] = pt(r1, a0 + i1);
  const big = a1 - a0 > 180 ? 1 : 0;
  return `M${ax} ${ay} A${r2} ${r2} 0 ${big} 1 ${bx} ${by} L${cx} ${cy} A${r1} ${r1} 0 ${big} 0 ${ex} ${ey} Z`;
};

export function HeroDial() {
  const [done, setDone] = useState(false);
  useEffect(() => {
    if (introStill()) { setDone(true); return; }
    const t = setTimeout(() => setDone(true), START + RECORD);
    return () => clearTimeout(t);
  }, []);

  const ring = (R_OUT / V) * 50; // the ring's half-size, in % of the drawing
  // The freeze's centerline, drawn right to left so text on it reads left to
  // right along the bottom of the ring.
  const RM = (B_IN + B_OUT) / 2;
  const [mx0, my0] = pt(RM, deg(FREEZE_AT + FREEZE) - 2), [mx1, my1] = pt(RM, deg(FREEZE_AT) + 2);
  const frame = (f: { at: number; n: number }, face = false) => (
    <path
      key={f.at}
      className={face ? "dial-frame dial-frame-face" : "dial-frame"}
      data-freeze={!face && f.n >= 3 ? "" : undefined}
      d={sector(f.at, f.at + f.n)}
      strokeWidth={RR * 2}
      style={{ "--t": `${START + (f.at / SLOTS) * RECORD}ms`, "--d": `${f.n * (RECORD / SLOTS) * 2}ms` } as CSSProperties}
    />
  );

  return (
    <figure
      className="hero-dial"
      data-done={done || undefined}
      style={{ "--start": `${START}ms`, "--record": `${RECORD}ms` } as CSSProperties}
      aria-label={`Half a second of a scroll at 60 Hz: ${FRAMES.length} frames, every one on time but one that froze for 83 milliseconds, ${FPS} fps.`}
    >
      {/* The ring's own box, for the signal line to plug into its edge. */}
      <span className="hero-dial-ring" data-signal data-signal-in="top" data-signal-out="bottom" aria-hidden="true" style={{ inset: `${50 - ring}%` }} />
      <svg viewBox={`${-V} ${-V} ${V * 2} ${V * 2}`} aria-hidden="true">
        <defs>
          {/* The frames' lit face, across the bar's depth: bright outer edge,
              light falling off, shade at the inner base (the timeline's
              top-lit face, turned to follow the ring). */}
          <radialGradient id="dial-face" cx="0" cy="0" r={B_OUT} gradientUnits="userSpaceOnUse">
            <stop offset={B_IN / B_OUT} stopColor="var(--face-lo-solid)" stopOpacity="var(--face-lo-a)" />
            <stop offset={(B_IN + (B_OUT - B_IN) * 0.45) / B_OUT} stopColor="#fff" stopOpacity="0" />
            <stop offset={(B_OUT - 1.5) / B_OUT} stopColor="#fff" stopOpacity="var(--face-hi-a)" />
            <stop offset="1" stopColor="#fff" stopOpacity="var(--face-edge-a)" />
          </radialGradient>
          <linearGradient id="dial-well-fill" x1="0" y1={-R_OUT} x2="0" y2={R_OUT} gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="var(--recess)" />
            <stop offset="1" stopColor="var(--well-end)" />
          </linearGradient>
          <linearGradient id="dial-lip" x1="0" y1={-R_OUT} x2="0" y2={R_OUT} gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="var(--dial-shade)" />
            <stop offset="0.5" stopColor="var(--dial-shade)" stopOpacity="0.35" />
            <stop offset="1" stopColor="var(--dial-shade)" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="dial-edge" x1="0" y1={-R_OUT} x2="0" y2={R_OUT} gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="var(--dial-edge-top)" />
            <stop offset="0.5" stopColor="var(--dial-edge-top)" stopOpacity="0" />
            <stop offset="0.5" stopColor="var(--dial-edge-bottom)" stopOpacity="0" />
            <stop offset="1" stopColor="var(--dial-edge-bottom)" />
          </linearGradient>
          <filter id="dial-soft" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="2" /></filter>
          <clipPath id="dial-ring"><path clipRule="evenodd" d={RING} /></clipPath>
          {/* The bars' shapes, as one mask: the lit face is laid once over
              all of them, so it never doubles where a bar's stroke (its
              round corners) overlaps its fill. Bars pop in here too. */}
          <mask id="dial-bars" maskUnits="userSpaceOnUse" x={-V} y={-V} width={V * 2} height={V * 2}>
            <g className="dial-mask">{FRAMES.map((f) => frame(f, true))}</g>
          </mask>
        </defs>
        {/* The sunk ring: the tracks' fill, a shade under its outer lip
            (deepest at the top), a lit inner edge, cut edges outside. */}
        <path fillRule="evenodd" fill="url(#dial-well-fill)" d={RING} />
        <circle r={R_OUT - 1} fill="none" stroke="url(#dial-lip)" strokeWidth="6" filter="url(#dial-soft)" clipPath="url(#dial-ring)" />
        <circle className="dial-lip" r={R_IN + 0.5} />
        <circle r={R_OUT + 0.5} fill="none" stroke="url(#dial-edge)" strokeWidth="1" />
        {/* The time axis: a hairline per refresh, a longer labeled tick every
            100 ms. Zero is the signal line's socket at the top. */}
        {Array.from({ length: SLOTS }, (_, i) => {
          const major = i > 0 && i % 6 === 0;
          const [x0, y0] = pt(R_TICK, deg(i)), [x1, y1] = pt(R_TICK + (major ? 10 : 5), deg(i));
          return <line key={i} className="dial-tick" data-major={major || undefined} x1={x0} y1={y0} x2={x1} y2={y1} />;
        })}
        {[1, 2, 3, 4].map((k) => {
          const [x, y] = pt(R_LABEL, deg(k * 6));
          return <text key={k} className="dial-label num" x={x} y={y} textAnchor="middle" dominantBaseline="central">{k * 100}</text>;
        })}
        {/* The time axis echoed outward: hairline rings, each fainter, that
            vanish into the page (shown with the hero's "glow" backdrop). */}
        <g className="dial-echo">
          {ECHO.map((r, i) => {
            // Open where the signal line crosses: at the top (zero, where it
            // drops in) and at the bottom (where it leaves), 10 units each side.
            const g = (Math.asin(ECHO_GAP / r) * 180) / Math.PI;
            const [ax, ay] = pt(r, g), [bx, by] = pt(r, 180 - g), [cx, cy] = pt(r, 180 + g), [dx, dy] = pt(r, 360 - g);
            // Each opening's edges end in short ticks, top and bottom alike.
            const tick = (a: number) => { const [x0, y0] = pt(r - 4, a), [x1, y1] = pt(r + 4, a); return `M${x0} ${y0} L${x1} ${y1}`; };
            return (
              <g key={r} data-i={i}>
                <path d={`M${ax} ${ay} A${r} ${r} 0 0 1 ${bx} ${by} M${cx} ${cy} A${r} ${r} 0 0 1 ${dx} ${dy}`} />
                {/* Zero: the opening's edges marked as ticks, the line between. */}
                <path className="dial-echo-zero" d={[g, -g, 180 - g, 180 + g].map(tick).join(" ")} />
              </g>
            );
          })}
        </g>
        {/* The hub, raised, holding the readout. */}
        <circle className="dial-hub" r={R_IN - 14} />
        {/* The frames, then their lit face through the bars' mask. */}
        <g className="dial-frames">{FRAMES.map((f) => frame(f))}</g>
        <path className="dial-face" fillRule="evenodd" fill="url(#dial-face)" mask="url(#dial-bars)"
          d={`M${B_OUT} 0A${B_OUT} ${B_OUT} 0 1 0 ${-B_OUT} 0A${B_OUT} ${B_OUT} 0 1 0 ${B_OUT} 0ZM${B_IN} 0A${B_IN} ${B_IN} 0 1 1 ${-B_IN} 0A${B_IN} ${B_IN} 0 1 1 ${B_IN} 0Z`} />
        {/* The freeze's length, set into the bar along its curve. */}
        <path id="dial-freeze-mid" d={`M${mx0} ${my0} A${RM} ${RM} 0 0 0 ${mx1} ${my1}`} fill="none" />
        <text className="dial-ms num" dominantBaseline="central">
          <textPath href="#dial-freeze-mid" startOffset="50%" textAnchor="middle">{Math.round((FREEZE * 1000) / 60)} ms</textPath>
        </text>
        <line className="dial-hand" x1="0" y1={-(R_IN - 10)} x2="0" y2={-(R_OUT + 2)} />
      </svg>
      {/* The hub as a two-row display: the frame rate, then the longest
          frame (the freeze) beneath it in red. */}
      <span className="dial-readout">
        <span className="dial-rate num">
          <CountUp value={done ? FPS : 0} />
          <span className="dial-unit">fps</span>
        </span>
      </span>
    </figure>
  );
}
