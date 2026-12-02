import { useEffect, useRef, useState, type CSSProperties } from "react";
import { introStill } from "../../shared/motion";
import { DeviceIcon, type Device } from "./DeviceIcon";
import { CountUp, useNarrow } from "./ui";

// Half a second of the same scroll on three devices, as a strobe: one dot
// glides across each lane at the same speed, but is only drawn when that
// device delivers a frame, and every draw leaves a phosphor afterimage. The
// laptop leaves a dense, even trail; a phone's thins where frames run late;
// in a freeze the dot hangs, then jumps, and the hang is named in the gap.
// On time is green, late amber, a freeze (50 ms or more) red; problems stay
// brightest once the trail has faded. The first time the rows come into
// view, the trail draws left to right in real order (slowed down so the
// difference can be seen).

const SPAN = 500;               // ms shown
const BUDGET = 1000 / 60;       // one refresh at 60 Hz
const SLOTS = Math.round(SPAN / BUDGET);
const SLOW = 3;                 // playback is this many times slower than real time
const LEAD = 200;               // ms before recording starts
const TICKS = [0, 100, 200, 300, 400, 500];
// Phones show the first 300 ms (Android's freeze included), so the bars stay wide.
const NARROW_SPAN = 300;

type Frame = { at: number; slots: number };
type Row = { name: string; device: Device; frames: Frame[] };

/**
 * A repeatable run as frames, each lasting a whole number of refreshes.
 * Some frames run one refresh late; a freeze holds one frame for several.
 */
function run(seed: number, late: number, freezes: { at: number; slots: number }[]): Frame[] {
  let s = seed;
  const rand = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const out: Frame[] = [];
  let at = 0;
  while (at < SLOTS) {
    const freeze = freezes.find((f) => f.at === at);
    const slots = Math.min(SLOTS - at, freeze ? freeze.slots : at > 0 && rand() < late ? 2 : 1);
    out.push({ at, slots });
    at += slots;
  }
  return out;
}

const ROWS: Row[] = [
  { name: "Laptop", device: "laptop", frames: run(7, 0, []) },
  { name: "iPhone", device: "apple", frames: run(11, 0.1, []) },
  { name: "Android", device: "android", frames: run(23, 0.2, [{ at: 12, slots: 5 }]) },
];

const tier = (slots: number) => (slots >= 3 ? "freeze" : slots === 2 ? "late" : undefined);

export function FrameTimeline() {
  const narrow = useNarrow();
  const span = narrow ? NARROW_SPAN : SPAN;
  const slots = Math.round(span / BUDGET);
  const ticks = TICKS.filter((t) => t <= span);
  const el = useRef<HTMLElement>(null);
  const [play, setPlay] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (introStill()) { setPlay(true); setDone(true); return; }
    let timer = 0;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      setPlay(true);
      timer = window.setTimeout(() => setDone(true), LEAD + SPAN * SLOW);
    }, { rootMargin: "0px 0px -20% 0px" });
    io.observe(el.current!);
    return () => { io.disconnect(); clearTimeout(timer); };
  }, []);

  return (
    <figure
      ref={el}
      className="tl"
      data-signal="fan"
      data-play={play || undefined}
      data-done={done || undefined}
      style={{ "--slots": slots } as CSSProperties}
      aria-label="Half a second of the same scroll on a laptop, an iPhone and an Android phone. The laptop draws every frame in one 16.7 ms refresh, 60 fps. The iPhone runs some frames late, 54 fps. The Android runs more late and freezes for 83 ms, 40 fps."
    >
      {ROWS.map((row) => (
        <div key={row.name} className="tl-row">
          <div className="frames-head">
            <span className="frames-icon"><DeviceIcon device={row.device} /></span>
            <span className="frames-device">{row.name}</span>
          </div>
          <div className="tl-lanebox"><div className="tl-track" aria-hidden="true" style={{ "--slots": slots } as CSSProperties}><div className="tl-lane strobe">
            {row.frames.filter((f) => f.at < slots).map((f, i, all) => ({ ...f, slots: Math.min(f.slots, slots - f.at), last: i === all.length - 1 })).map((f) => (
              <span
                key={f.at}
                className="strobe-ghost"
                data-tier={tier(f.slots)}
                data-last={f.last || undefined}
                style={{
                  "--at": f.at,
                  "--t": `${LEAD + f.at * BUDGET * SLOW}ms`,
                  "--d": `${f.slots * BUDGET * SLOW}ms`,
                } as CSSProperties}
              />
            ))}
            {/* The hang, named in the gap the shape jumped across. */}
            {row.frames.filter((f) => f.slots >= 3 && f.at + f.slots < slots).map((f) => (
              <span
                key={`ms${f.at}`}
                className="strobe-ms num"
                style={{ "--mid": f.at + 0.5 + f.slots / 2, "--t": `${LEAD + (f.at + f.slots) * BUDGET * SLOW}ms` } as CSSProperties}
              >
                {Math.round(f.slots * BUDGET)} ms
              </span>
            ))}
          </div></div></div>
          {/* The lane's output: its frame rate on a readout plate where the signal leaves. */}
          <span className="frames-plate num">
            <CountUp value={done ? Math.round(row.frames.length * 1000 / SPAN) : 0} />
            <span className="frames-unit">fps</span>
          </span>
        </div>
      ))}
      <div className="tl-row tl-axis-row" aria-hidden="true">
        <div className="tl-lanebox">
          <div className="tl-axis num">
            {ticks.map((t) => (
              <span key={t} style={{ left: `${(t / span) * 100}%` }}>{t === span ? `${t} ms` : t}</span>
            ))}
          </div>
        </div>
      </div>
    </figure>
  );
}
