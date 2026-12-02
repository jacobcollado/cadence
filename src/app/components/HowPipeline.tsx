import { useEffect, useRef, useState, type CSSProperties } from "react";
import { introStill } from "../../shared/motion";

// How it works, carried by the signal line. The page's groove runs straight
// across the section and does the explaining: it threads through an empty
// socket where <Cadence /> seats, then one where ?perf seats, then plugs into
// a short frame track that records once both are in, Gallery freezing. Each
// badge seats as the line reaches it. Titles sit under each stop. On phones,
// where the line is off, the stops stack.
//
// SignalLine finds this picture by data-signal="thread": it runs to the
// first [data-signal-tag], out of each tag's far side into the next, and
// into the track's port.

// The recorded frames, as refreshes each one took, grouped by section.
const GROUPS = [
  { name: "Hero", frames: [1, 1, 1, 1, 1, 1] },
  { name: "Gallery", frames: [1, 2, 5, 2], bad: true },
  { name: "Footer", frames: [1, 1, 1, 1, 1] },
];
const SLOTS = GROUPS.reduce((n, g) => n + g.frames.reduce((a, b) => a + b, 0), 0);
const RECORD = 1000; // ms for the whole row to record
const tier = (slots: number) => (slots >= 3 ? "freeze" : slots === 2 ? "late" : undefined);
// Where the freeze ends, so Gallery's label turns as its frame finishes.
const FREEZE_END = (() => {
  let at = 0;
  for (const g of GROUPS) for (const s of g.frames) { at += s; if (s >= 3) return (at / SLOTS) * RECORD; }
  return RECORD;
})();

// When each part plays, in ms after the section is seen. The line's leg takes
// --dur-draw (900 ms, eased) and this stretch is its last part, so the badges
// seat as the groove arrives at each socket, and recording starts once it
// has plugged into the track.
const AT = { probe: 560, perf: 740, recording: 1000, caught: 1000 + FREEZE_END };
type Phase = keyof typeof AT;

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
    // The same margin as the signal line's, so the two start together.
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      for (const k of all) timers.push(window.setTimeout(() => setOn((s) => new Set(s).add(k)), AT[k]));
    }, { rootMargin: "0px 0px -15% 0px" });
    io.observe(el.current!);
    return () => { io.disconnect(); timers.forEach(clearTimeout); };
  }, []);
  const flags = Object.fromEntries([...on].map((k) => [`data-${k}`, ""]));
  return (
    <ol ref={el} className="pipe thread" data-signal="thread" {...flags}>
      <li className="thread-step">
        <div className="thread-stage" aria-hidden="true">
          <span className="thread-socket" data-signal-tag data-seated={on.has("probe") || undefined}>
            <span className="pipe-probe">{"<Cadence />"}</span>
          </span>
        </div>
        <h3 className="how-title">Install the probe</h3>
        <p className="meta">Mount it once in your root layout.</p>
      </li>
      <li className="thread-step">
        <div className="thread-stage" aria-hidden="true">
          <span className="thread-socket" data-signal-tag data-seated={on.has("perf") || undefined}>
            <span className="pipe-perf">?perf</span>
          </span>
        </div>
        <h3 className="how-title">Open with <span className="nowrap">?perf</span></h3>
        <p className="meta">The probe loads only with <span className="nowrap">?perf</span> in the URL.</p>
      </li>
      <li className="thread-step">
        <div className="thread-stage" aria-hidden="true">
          <Track />
        </div>
        <h3 className="how-title">Read the report</h3>
        <p className="meta">Frame times per section, with the cause.</p>
      </li>
    </ol>
  );
}
