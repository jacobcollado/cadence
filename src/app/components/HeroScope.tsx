import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { introStill } from "../../shared/motion";
import { useNarrow } from "./ui";

// The hero's visual as a logic analyzer: the page's frame clock, traced live
// in phosphor. Every frame flips the trace, so frames on time draw an even
// square wave, the page's cadence. A record head sweeps the screen and the
// trace draws in behind it, glowing where it was just drawn and fading to a
// trace. Then one frame stalls: the level holds, red, while a counter above
// it ticks up, 17, 33, 50, 67, 83 ms, and only then does the clock flip again
// and the rhythm resume. The freeze stays brightest. The page's signal line
// enters the screen on its left and leaves on its right.
//
// (HeroStall.tsx, the row of bars, is the alternative: swap it in Home.tsx.)

const WIDE = { before: 20, freeze: 5, after: 15 };
const NARROW = { before: 9, freeze: 5, after: 8 }; // phones: fewer, wider steps
const SLOT = 80; // ms per refresh while recording (slowed so the stall is felt)
const START = 600; // ms, once the signal line has reached the screen
const BUDGET = 1000 / 60;
// The two levels of the clock, as fractions of the screen's height.
const HIGH = 0.14, LOW = 0.86;

export function HeroScope() {
  const shape = useNarrow() ? NARROW : WIDE;
  const frames: { at: number; n: number }[] = [];
  let at = 0;
  for (let i = 0; i < shape.before; i++) frames.push({ at: at++, n: 1 });
  const freeze = { at, n: shape.freeze };
  frames.push(freeze);
  at += shape.freeze;
  for (let i = 0; i < shape.after; i++) frames.push({ at: at++, n: 1 });
  const slots = at;
  const total = slots * SLOT;
  const final = Math.round(shape.freeze * BUDGET);

  // The counter over the freeze ticks up a refresh at a time while it holds.
  const [ms, setMs] = useState(() => (introStill() ? final : 0));
  useEffect(() => {
    if (introStill()) { setMs(final); return; }
    const t0 = START + freeze.at * SLOT;
    const timers = Array.from({ length: shape.freeze }, (_, k) =>
      window.setTimeout(() => setMs(Math.round((k + 1) * BUDGET)), t0 + k * SLOT),
    );
    return () => timers.forEach(clearTimeout);
  }, [final, freeze.at, shape.freeze]);

  // The trace is drawn in the screen's own pixels, so its strokes and
  // corners stay crisp at any width. The hero's refresh grid takes its pitch
  // and phase from here too, so its hairlines fall on the clock's edges.
  const lane = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  useLayoutEffect(() => {
    const el = lane.current, hero = el?.closest<HTMLElement>(".hero");
    if (!el) return;
    const set = () => {
      setSize({ w: el.offsetWidth, h: el.offsetHeight });
      if (!hero) return;
      const l = el.getBoundingClientRect(), r = hero.getBoundingClientRect();
      const pitch = l.width / slots;
      hero.style.setProperty("--grid-pitch", `${pitch}px`);
      hero.style.setProperty("--grid-off", `${(l.left - r.left - 0.5) % pitch}px`);
    };
    set();
    const ro = new ResizeObserver(set);
    ro.observe(el);
    if (hero) ro.observe(hero);
    return () => ro.disconnect();
  }, [slots]);

  const { w, h } = size;
  const pitch = w / slots;
  const y = (k: number) => Math.round((k % 2 === 0 ? HIGH : LOW) * h) + 0.5;
  const fx = (n: number) => Math.round(n * pitch);
  const fi = frames.indexOf(freeze);

  return (
    <figure
      className="hero-signal hero-stall hero-scope"
      style={{ "--start": `${START}ms`, "--total": `${total}ms` } as CSSProperties}
      aria-label={`A scroll's frames traced as a clock: an even rhythm, except one frame that held for ${final} milliseconds.`}
    >
      <div className="hero-tl" style={{ "--slots": slots } as CSSProperties}>
        <div className="tl-track" data-signal aria-hidden="true"><div className="tl-lane scope-lane" ref={lane}>
          {w > 0 && (
            <svg className="scope" width={w} height={h} viewBox={`0 0 ${w} ${h}`}>
              {frames.map((f, k) => {
                const t = START + f.at * SLOT, d = f.n * SLOT;
                const tier = f.n >= 3 ? "freeze" : undefined;
                const x0 = fx(f.at), x1 = fx(f.at + f.n);
                return (
                  <g key={f.at} data-tier={tier} style={{ "--t": `${t}ms`, "--d": `${d}ms` } as CSSProperties}>
                    {/* The flip into this frame, there the instant it starts. */}
                    {k > 0 && <path className="scope-edge" d={`M${x0} ${y(k - 1)} V${y(k)}`} />}
                    {/* The level it holds, drawn in as the head crosses it. */}
                    <path className="scope-run" d={`M${x0} ${y(k)} H${x1}`} pathLength={1} />
                  </g>
                );
              })}
            </svg>
          )}
          {/* The counter, over the held level on the side the trace isn't. */}
          {ms > 0 && w > 0 && (
            <span
              className="scope-ms num"
              data-below={fi % 2 === 0 || undefined}
              style={{ left: (fx(freeze.at) + fx(freeze.at + freeze.n)) / 2, top: y(fi) } as CSSProperties}
            >
              {ms} ms
            </span>
          )}
          <span className="stall-head" />
        </div></div>
      </div>
    </figure>
  );
}
