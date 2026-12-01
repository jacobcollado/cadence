import type { CSSProperties } from "react";
import { RatingTag, useNarrow } from "./ui";
import type { Rating } from "../../shared/stats";

// An example report's top, in the frame timeline's material: its verdict and
// frame rate, then one frame strip, each frame as long as it took. It records
// in left to right the first time its section is seen.

export type Group = { name: string; frames: number[] }; // frames as refreshes each took

const RECORD = 1100; // ms for a strip to record
const tier = (slots: number) => (slots >= 3 ? "freeze" : slots === 2 ? "late" : undefined);

// Phones show the first stretch of the run, so the bars stay wide.
const NARROW_SLOTS = 22;

export function ExampleRun({ rating, groups: all }: { rating: Rating; groups: Group[] }) {
  // The frame rate is always the whole run's.
  const total = all.reduce((n, g) => n + g.frames.reduce((a, b) => a + b, 0), 0);
  const fps = Math.round((all.reduce((n, g) => n + g.frames.length, 0) / total) * 60);
  const narrow = useNarrow();
  let room = narrow ? NARROW_SLOTS : Infinity;
  const groups = all.map((g) => ({ ...g, frames: g.frames.filter((n) => (room -= n) >= 0) }));
  const slots = groups.reduce((n, g) => n + g.frames.reduce((a, b) => a + b, 0), 0);
  let at = 0;
  return (
    <span className="ex-run" aria-hidden="true">
      <span className="ex-head">
        <RatingTag rating={rating} size={28} />
        <span className="ex-fps num">{fps}<span className="frames-unit">fps</span></span>
      </span>
      <span className="ex-tl" style={{ "--slots": slots } as CSSProperties}>
        <span className="tl-track"><span className="tl-lane">
          {groups.flatMap((g) => g.frames.map((n) => {
            const f = { at, n };
            at += n;
            return (
              <span
                key={f.at}
                className="tl-frame"
                data-tier={tier(n)}
                style={{ "--at": f.at, "--n": n, "--t": `${200 + (f.at / slots) * RECORD}ms`, "--d": `${(n / slots) * RECORD}ms` } as CSSProperties}
              />
            );
          }))}
        </span></span>
      </span>
    </span>
  );
}
