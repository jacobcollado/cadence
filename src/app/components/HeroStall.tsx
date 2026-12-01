import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { introStill } from "../../shared/motion";
import { useNarrow } from "./ui";

// The hero's visual: one wide row of frames, recorded live. A record head
// sweeps the row at a steady cadence and each frame records in as it passes,
// green, on time. Then one frame stalls: its bar keeps stretching under the
// head while the counter inside it ticks up, 17, 33, 50, 67, 83 ms, and only
// then does the recording snap back to pace. The freeze keeps its length
// written on it. Each frame leaves an afterglow hanging below the row, like
// phosphor, that decays; the freeze's lingers. The page's signal line enters the row on its left and
// leaves on its right.

const WIDE = { before: 20, freeze: 5, after: 15 };
const NARROW = { before: 9, freeze: 5, after: 8 }; // phones: fewer, wider bars
const SLOT = 80; // ms per refresh while recording (slowed so the stall is felt)
const START = 600; // ms, once the signal line has reached the row
const BUDGET = 1000 / 60;

export function HeroStall() {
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

  // The counter inside the freeze ticks up a refresh at a time while it stalls.
  const [ms, setMs] = useState(() => (introStill() ? final : 0));
  useEffect(() => {
    if (introStill()) { setMs(final); return; }
    const t0 = START + freeze.at * SLOT;
    const timers = Array.from({ length: shape.freeze }, (_, k) =>
      window.setTimeout(() => setMs(Math.round((k + 1) * BUDGET)), t0 + k * SLOT),
    );
    return () => timers.forEach(clearTimeout);
  }, [final, freeze.at, shape.freeze]);

  // The hero's refresh grid takes its pitch and phase from this row, so its
  // hairlines fall exactly in the gaps between bars and carry them up and
  // down the hero.
  const lane = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = lane.current, hero = el?.closest<HTMLElement>(".hero");
    if (!el || !hero) return;
    const set = () => {
      const l = el.getBoundingClientRect(), h = hero.getBoundingClientRect();
      const pitch = l.width / slots;
      hero.style.setProperty("--grid-pitch", `${pitch}px`);
      hero.style.setProperty("--grid-off", `${(l.left - h.left - 0.5) % pitch}px`);
    };
    set();
    const ro = new ResizeObserver(set);
    ro.observe(el);
    ro.observe(hero);
    return () => ro.disconnect();
  }, [slots]);

  return (
    <figure
      className="hero-signal hero-stall"
      style={{ "--start": `${START}ms`, "--total": `${total}ms` } as CSSProperties}
      aria-label={`A scroll recorded frame by frame: every frame on time except one that stalled for ${final} milliseconds.`}
    >
      <div className="hero-tl" style={{ "--slots": slots } as CSSProperties}>
        <div className="tl-track" data-signal aria-hidden="true"><div className="tl-lane" ref={lane}>
          {frames.map((f) => (
            <span
              key={f.at}
              className="tl-frame"
              data-tier={f.n >= 3 ? "freeze" : undefined}
              style={{ "--at": f.at, "--n": f.n, "--t": `${START + f.at * SLOT}ms`, "--d": `${f.n * SLOT}ms` } as CSSProperties}
            >
              {f.n >= 3 && ms > 0 && <span className="tl-ms num stall-ms">{ms} ms</span>}
            </span>
          ))}
          {/* Afterglow: each frame leaves a streak of its light hanging below
              the row, like phosphor on a scope, decaying once drawn; the
              freeze's lasts longest. */}
          {frames.map((f) => (
            <span
              key={`g${f.at}`}
              className="stall-glow"
              data-tier={f.n >= 3 ? "freeze" : undefined}
              style={{ "--at": f.at, "--n": f.n, "--t": `${START + f.at * SLOT}ms` } as CSSProperties}
            />
          ))}
          <span className="stall-head" />
        </div></div>
      </div>
    </figure>
  );
}
