import { useEffect, useRef, useState, type CSSProperties } from "react";
import { introStill } from "../../shared/motion";
import { ScoreRing, useNarrow } from "./ui";

// One janky scroll, read through three tools. A single frame strip in the
// timeline's material, with the tools as tabs above it. Lighthouse grades the
// load and never sees the scroll: a score over an empty, dashed strip.
// DevTools records every frame, but plain and unnamed. Cadence colors the
// late and frozen frames, names the sections under them and tags the cause
// on the freeze. It steps through the three once when first seen, then rests
// on Cadence; a tab picks one.

type Lens = "lighthouse" | "devtools" | "cadence";
const LENSES: { id: Lens; label: string }[] = [
  { id: "lighthouse", label: "Lighthouse" },
  { id: "devtools", label: "DevTools" },
  { id: "cadence", label: "cadence" },
];

// Each section's frames, as the refreshes each took.
const SECTIONS: { name: string; frames: number[]; cause?: string }[] = [
  { name: "Hero", frames: [1, 1, 1, 1, 1] },
  { name: "Features", frames: [1, 1, 2, 1, 1] },
  { name: "Pricing", frames: [1, 3, 4, 2, 3, 1], cause: "Forced layout" },
  { name: "Footer", frames: [1, 1, 1, 1, 1] },
];
// Phones show fewer refreshes around the freeze, so the bars stay wide.
const NARROW: typeof SECTIONS = [
  { name: "Hero", frames: [1, 1] },
  { name: "Features", frames: [1, 2, 1] },
  { name: "Pricing", frames: [1, 3, 4, 2, 3, 1], cause: "Forced layout" },
  { name: "Footer", frames: [1, 1] },
];
const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);
const tier = (n: number) => (n >= 3 ? "freeze" : n === 2 ? "late" : undefined);
const STEP = 2000; // ms each lens holds while stepping

export function VsLens() {
  const el = useRef<HTMLElement>(null);
  const [lens, setLens] = useState<Lens>("lighthouse");
  const timers = useRef<number[]>([]);
  const stop = () => { timers.current.forEach(clearTimeout); timers.current = []; };

  useEffect(() => {
    if (introStill()) { setLens("cadence"); return; }
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      timers.current = [
        window.setTimeout(() => setLens("devtools"), STEP),
        window.setTimeout(() => setLens("cadence"), STEP * 2),
      ];
    }, { rootMargin: "0px 0px -25% 0px" });
    io.observe(el.current!);
    return () => { io.disconnect(); stop(); };
  }, []);

  const sections = useNarrow() ? NARROW : SECTIONS;
  const SLOTS = sections.reduce((n, s) => n + sum(s.frames), 0);
  let at = 0;
  const groups = sections.map((s) => {
    const g = { ...s, at, n: sum(s.frames) };
    at += g.n;
    return g;
  });
  const bad = groups.find((g) => g.cause)!;
  let f = 0;

  return (
    <figure
      ref={el}
      className="lens"
      data-lens={lens}
      aria-label="The same scroll read by three tools. Lighthouse scores the load 96 and doesn't measure the scroll. DevTools records every frame, unnamed. Cadence splits the frames by section and shows that Pricing froze from forced layout."
    >
      <div className="lens-tabs" role="tablist" aria-label="Tool">
        {LENSES.map((l) => (
          <button
            key={l.id}
            role="tab"
            aria-selected={lens === l.id}
            className={l.id === "cadence" ? "lens-ours" : undefined}
            onClick={() => { stop(); setLens(l.id); }}
          >
            {l.label}
          </button>
        ))}
      </div>
      <div className="lens-panel" data-signal aria-hidden="true">
        <div className="lens-tl" style={{ "--slots": SLOTS } as CSSProperties}>
          {/* What the tool says about the scroll, above it. */}
          <div className="lens-notes">
            <span className="lens-note lens-score" data-on={lens === "lighthouse" || undefined}>
              <ScoreRing score={96} size={28} />
              <span>Load only</span>
            </span>
            <span
              className="lens-note lens-cause"
              data-on={lens === "cadence" || undefined}
              style={{ "--c": bad.at + bad.n / 2 } as CSSProperties}
            >
              {bad.cause}
            </span>
          </div>
          <div className="tl-track"><div className="tl-lane">
            {groups.flatMap((g) => g.frames.map((n) => {
              const fr = { at: f, n };
              f += n;
              return (
                <span
                  key={fr.at}
                  className="tl-frame"
                  data-tier={tier(n)}
                  style={{ "--at": fr.at, "--n": n } as CSSProperties}
                >
                  {n >= 3 && <span className="tl-ms num">{Math.round((n * 1000) / 60)}</span>}
                </span>
              );
            }))}
          </div></div>
          <div className="lens-groups">
            {groups.map((g) => (
              <span key={g.name} data-bad={g.cause ? "" : undefined} style={{ flexGrow: g.n }}>{g.name}</span>
            ))}
          </div>
        </div>
      </div>
    </figure>
  );
}
