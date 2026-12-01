import { useEffect, useRef, useState, type CSSProperties } from "react";
import { introStill } from "../../shared/motion";

// How it works as one pipeline, in the hero's and the frame timeline's
// material: a single recessed band that plays left to right once it's seen.
// The <Cadence /> line drops into the layout file; the page, as a small slab
// stack, gets the ?perf frame stepping down it until it catches on Gallery;
// then the frames it recorded fill a timeline row grouped by section, with
// Gallery's late and frozen. Each stage is numbered on a ringed handle on the
// band's top edge, and its ring turns ink as that stage plays. On phones the stages stack, each in its own panel.

const COS = Math.cos((22 * Math.PI) / 180), SIN = Math.sin((22 * Math.PI) / 180);
const A = 130, B = 70, GAP = 34, T = 6;
const CX = 120 - ((A + B) * COS) / 2 + B * COS;
const Y0 = 82;
const P = (x: number, y: number, z: number) => `${(CX + (x - y) * COS).toFixed(1)},${(Y0 + (x + y) * SIN - z).toFixed(1)}`;
const quad = (q: [number, number][], z: number) => q.map(([x, y]) => P(x, y, z)).join(" ");
const plane = (z: number, m = 0) => quad([[-m, -m], [A + m, -m], [A + m, B + m], [-m, B + m]], z);

const SLABS = [
  { name: "Hero", blocks: [[0.18, 0.2, 0.82, 0.42], [0.3, 0.55, 0.7, 0.68]] },
  { name: "Gallery", blocks: [[0.08, 0.15, 0.34, 0.45], [0.38, 0.15, 0.62, 0.45], [0.66, 0.15, 0.92, 0.45], [0.08, 0.55, 0.34, 0.85], [0.38, 0.55, 0.62, 0.85], [0.66, 0.55, 0.92, 0.85]] },
  { name: "Footer", blocks: [[0.08, 0.3, 0.26, 0.45], [0.08, 0.58, 0.2, 0.7], [0.4, 0.3, 0.58, 0.45], [0.4, 0.58, 0.52, 0.7], [0.72, 0.3, 0.9, 0.45]] },
];
const BAD = 1;
// The drawing's own bounds (the frame at its widest, the bottom slab's lower
// edge), so it sizes by what's drawn, not by empty margin.
const M = 7, R = 3.5;
const VIEW = (() => {
  const left = CX - (B + M) * COS - R, right = CX + (A + M) * COS + R;
  const top = Y0 - M * 2 * SIN - (SLABS.length - 1) * GAP - R;
  const bottom = Y0 + (A + B) * SIN + T + 2;
  return `${left.toFixed(1)} ${top.toFixed(1)} ${(right - left).toFixed(1)} ${(bottom - top).toFixed(1)}`;
})();
const zOf = (i: number) => (SLABS.length - 1 - i) * GAP;

// The recorded frames, as refreshes each one took, grouped by section.
const GROUPS = [
  { name: "Hero", frames: [1, 1, 1, 1, 1, 1] },
  { name: "Gallery", frames: [1, 2, 5, 2], bad: true },
  { name: "Footer", frames: [1, 1, 1, 1, 1] },
];
const SLOTS = GROUPS.reduce((n, g) => n + g.frames.reduce((a, b) => a + b, 0), 0);
const RECORD = 1000; // ms for the whole row to record
const tier = (slots: number) => (slots >= 3 ? "freeze" : slots === 2 ? "late" : undefined);

// When each part of the sequence starts, in ms after the section is seen.
const AT = { dropped: 300, linked1: 1000, framed: 1400, moved: 1800, caught: 2250, linked2: 2450, recording: 2850 };
type Phase = keyof typeof AT;

function Stack({ caught }: { caught: boolean }) {
  // The ?perf frame. It slides down over the stack; once it lands on Gallery
  // it's drawn just above that slab, so the top slab covers it, as it would
  // in space. (It changes layer on landing, not on setting off, so its slide
  // still plays.)
  const frame = (
    <g key="frame" className="pipe-frame bp-frame" data-caught={caught ? "" : undefined} style={{ "--drop": `${GAP * BAD}px` } as CSSProperties}>
      <polygon points={plane(zOf(0), 7)} />
      {[[-7, -7], [A + 7, -7], [A + 7, B + 7], [-7, B + 7]].map(([x, y], k) => {
        const [cx, cy] = P(x, y, zOf(0)).split(",");
        return <circle key={k} className="bp-handle" cx={cx} cy={cy} r={3.5} />;
      })}
    </g>
  );
  return (
    <svg className="pipe-svg" viewBox={VIEW} aria-hidden="true">
      {SLABS.map((_, j) => {
        const i = SLABS.length - 1 - j; // bottom first
        const slab = SLABS[i];
        const z = zOf(i);
        return [
          <g key={slab.name} className="bp-slab pipe-slab" data-bad={i === BAD && caught ? "" : undefined}>
            <polygon className="bp-side-l" points={quad([[0, B], [A, B]], z) + " " + quad([[A, B], [0, B]], z - T)} />
            <polygon className="bp-side-r" points={quad([[A, 0], [A, B]], z) + " " + quad([[A, B], [A, 0]], z - T)} />
            <polygon className="bp-top" points={plane(z)} />
            {slab.blocks.map(([x0, y0, x1, y1], k) => (
              <polygon key={k} className="bp-block" points={quad([[x0 * A, y0 * B], [x1 * A, y0 * B], [x1 * A, y1 * B], [x0 * A, y1 * B]], z)} />
            ))}
          </g>,
          caught && i === BAD ? frame : null,
        ];
      })}
      {!caught && frame}
    </svg>
  );
}

function Track() {
  let at = 0;
  return (
    <div className="pipe-tl">
      <div className="tl-track" style={{ "--slots": SLOTS } as CSSProperties}><div className="tl-lane">
        {GROUPS.flatMap((g) => g.frames.map((slots) => {
          const f = { at, slots };
          at += slots;
          return (
            <span
              key={f.at}
              className="tl-frame"
              data-tier={tier(slots)}
              style={{
                "--at": f.at,
                "--n": slots,
                "--t": `${(f.at / SLOTS) * RECORD}ms`,
                "--d": `${(slots / SLOTS) * RECORD}ms`,
              } as CSSProperties}
            >
              {slots >= 3 && <span className="tl-ms num">{Math.round((slots * 1000) / 60)} ms</span>}
            </span>
          );
        }))}
      </div></div>
      <div className="pipe-groups">
        {GROUPS.map((g) => (
          <span key={g.name} data-bad={g.bad || undefined} style={{ flexGrow: g.frames.reduce((a, b) => a + b, 0) }}>{g.name}</span>
        ))}
      </div>
    </div>
  );
}

export function HowPipeline() {
  const el = useRef<HTMLOListElement>(null);
  const [on, setOn] = useState<Set<Phase>>(new Set());
  useEffect(() => {
    const all = Object.keys(AT) as Phase[];
    if (introStill()) { setOn(new Set(all)); return; }
    const timers: number[] = [];
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      for (const k of all) timers.push(window.setTimeout(() => setOn((s) => new Set(s).add(k)), AT[k]));
    }, { rootMargin: "0px 0px -20% 0px" });
    io.observe(el.current!);
    return () => { io.disconnect(); timers.forEach(clearTimeout); };
  }, []);
  const flags = Object.fromEntries([...on].map((k) => [`data-${k}`, ""]));
  return (
    <ol ref={el} className="pipe" data-signal {...flags}>
      <li className="pipe-step">
        <div className="pipe-stage" aria-hidden="true">
          <span className="pipe-num num" data-on={on.has("dropped") || undefined}>1</span>
          <div className="pipe-file">
            <span className="pipe-file-name">layout.tsx</span>
            <span className="pipe-line" style={{ width: "54%" }} />
            <span className="pipe-line pipe-in" style={{ width: "40%" }} />
            <span className="pipe-slot"><span className="pipe-probe">{"<Cadence />"}</span></span>
            <span className="pipe-line pipe-in" style={{ width: "46%" }} />
            <span className="pipe-line" style={{ width: "32%" }} />
          </div>
        </div>
        <h3 className="how-title">Install the probe</h3>
        <p className="meta">Mount it once in your root layout.</p>
      </li>
      <li className="pipe-step">
        <div className="pipe-stage" aria-hidden="true">
          <span className="pipe-num num" data-on={on.has("framed") || undefined}>2</span>
          <span className="pipe-perf">?perf</span>
          <Stack caught={on.has("caught")} />
        </div>
        <h3 className="how-title">Open with <span className="nowrap">?perf</span></h3>
        <p className="meta">The probe loads only with ?perf in the URL.</p>
      </li>
      <li className="pipe-step">
        <div className="pipe-stage" aria-hidden="true">
          <span className="pipe-num num" data-on={on.has("recording") || undefined}>3</span>
          <Track />
        </div>
        <h3 className="how-title">Read the report</h3>
        <p className="meta">Frame times per section, with the cause.</p>
      </li>
    </ol>
  );
}
