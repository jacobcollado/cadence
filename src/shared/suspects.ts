import type { Run, Task } from "./run";
import { FREEZE, missed, type RunStats, type SectionStats } from "./stats";

// Which code most likely made a section drag. Every slow frame in the
// section is matched to the long frames the browser reported over it; the
// script, function and caller behind each are grouped, and ranked by how many
// of the section's slow frames they sat behind. What the browser couldn't
// trace is kept as its own line, so nothing is blamed without evidence.

export type SuspectKind = "script" | "forced" | "layout" | "untraced";

export interface Suspect {
  kind: SuspectKind;
  /** Function name, or the script when the browser gave no name. */
  name: string;
  /** Script file name, without its path. */
  file?: string;
  /** The full script address. */
  url?: string;
  /** What called it, in plain words ("A scroll listener"). */
  caller?: string;
  /** Slow frames in the section it sat behind. */
  frames: number;
  /** Freezes among those. */
  freezes: number;
  /** Time it ran across those frames, ms. */
  ms: number;
  /** Layout it forced, ms (forced only). */
  forced?: number;
  /** One concrete change for this code. */
  fix: string;
}

export interface SectionCause {
  /** Slow frames in the section: late or frozen. */
  slow: number;
  suspects: Suspect[];
}

/** A browser invoker name in plain words. */
export function callerLabel(inv?: string): string | undefined {
  if (!inv) return undefined;
  const i = inv.toLowerCase();
  if (/scroll/.test(i)) return "A scroll listener";
  if (/requestanimationframe/.test(i)) return "A requestAnimationFrame callback";
  if (/intersectionobserver/.test(i)) return "An IntersectionObserver callback";
  if (/resizeobserver/.test(i)) return "A ResizeObserver callback";
  if (/mutationobserver/.test(i)) return "A MutationObserver callback";
  if (/settimeout|setinterval|timerhandler/.test(i)) return "A timer";
  if (/(pointer|mouse|touch|wheel)/.test(i)) return "A pointer listener";
  if (/(click|key|input|change|submit)/.test(i)) return "An input listener";
  if (/resize/.test(i)) return "A resize listener";
  if (/(load|domcontentloaded)/.test(i)) return "Page load code";
  if (/promise|then|await|resolve/.test(i)) return "Async code";
  if (/^(https?:)?\/\//.test(i) || /\.js/.test(i)) return "A script loading";
  return undefined;
}

/** The fix that fits this code: by what called it, then by the work it did. */
function fixFor(kind: SuspectKind, name: string, caller: string | undefined, forcedShare: number): string {
  if (kind === "forced" || forcedShare > 0.3) {
    return `\`${name}\` reads layout (like \`getBoundingClientRect\` or \`offsetHeight\`) after changing styles, which forces the browser to lay out the page mid-script. Do all the reads first, then the writes, or move them into one \`requestAnimationFrame\`.`;
  }
  if (kind === "layout") {
    return "Style and layout ran long with no script to blame: large DOM changes, costly selectors or animating size and position. Animate `transform` and `opacity` instead, and add `content-visibility: auto` to long sections.";
  }
  if (kind === "untraced") {
    return "These frames ran late without a long script, so the time went to drawing or to small work on every frame: large blurs and shadows, big images, canvas, or a scroll handler. Try turning effects off in this section to find it.";
  }
  switch (caller) {
    case "A scroll listener":
      return `\`${name}\` runs on every scroll event. Make the listener \`{ passive: true }\`, do the work once per frame inside \`requestAnimationFrame\`, or replace it with an \`IntersectionObserver\` or CSS scroll-driven animation.`;
    case "A requestAnimationFrame callback":
      return `\`${name}\` runs every frame and takes longer than the frame allows. Do less per frame, cache what doesn't change, and stop the loop when its section is off screen.`;
    case "An IntersectionObserver callback":
    case "A ResizeObserver callback":
    case "A MutationObserver callback":
      return `\`${name}\` does heavy work when it fires. Keep the callback to setting a flag or class, and run the rest later with \`requestIdleCallback\` or \`scheduler.yield()\`.`;
    case "A timer":
      return `\`${name}\` runs from a timer while the page scrolls. Split it into chunks under 50 ms with \`scheduler.yield()\`, or defer it with \`requestIdleCallback\`.`;
    case "A pointer listener":
    case "An input listener":
      return `\`${name}\` blocks the frame when it handles input. Update what the person sees first, then yield with \`scheduler.yield()\` before the rest.`;
    case "A script loading":
    case "Page load code":
      return `This script was still starting up while the page scrolled. Load it with \`defer\` or only when its section nears the screen, and split its setup into smaller pieces.`;
    default:
      return `\`${name}\` ran past the 50 ms a frame can take. Split it into pieces with \`scheduler.yield()\`, defer what isn't urgent, or move heavy work into a Web Worker.`;
  }
}

function fileName(url?: string): string | undefined {
  if (!url) return undefined;
  const clean = url.split(/[?#]/)[0];
  return clean.split("/").filter(Boolean).pop() ?? clean;
}

/** The suspects for one section, most slow frames first. */
export function sectionCause(run: Run, stats: RunStats, section: SectionStats): SectionCause {
  const groups = new Map<string, Suspect & { forcedMs: number }>();
  let slow = 0, untraced = 0, untracedFreezes = 0, untracedMs = 0;
  const hasScript = (t: Task) => !!(t.src || t.fn || t.inv);

  for (let i = 0; i < run.frames.length; i++) {
    if (run.seg[i] !== section.index) continue;
    const d = run.frames[i] / 10;
    if (!missed(d, stats.interval)) continue;
    slow++;
    const end = stats.times[i], start = end - d;
    const during = run.tasks.filter((t) => t.t < end && t.t + t.d > start);
    if (!during.length) {
      untraced++;
      untracedMs += d;
      if (d >= FREEZE) untracedFreezes++;
      continue;
    }
    // Each task counts once per frame it overlapped.
    const seen = new Set<string>();
    for (const t of during) {
      const script = hasScript(t);
      const name = t.fn || fileName(t.src) || (t.inv && !callerLabel(t.inv) ? t.inv : undefined) || (script ? "An unnamed script" : "Style and layout");
      const kind: SuspectKind = script ? "script" : "layout";
      // The same function from a different caller gets its own line and fix.
      const key = `${kind} ${name} ${t.src ?? ""} ${callerLabel(t.inv) ?? ""}`;
      const g = groups.get(key) ?? {
        kind, name, url: t.src, file: t.fn ? fileName(t.src) : undefined, caller: callerLabel(t.inv),
        frames: 0, freezes: 0, ms: 0, forcedMs: 0, fix: "",
      };
      // A frame counts once per suspect; every task's time counts.
      if (!seen.has(key)) {
        seen.add(key);
        g.frames++;
        if (d >= FREEZE) g.freezes++;
      }
      const overlap = Math.min(end, t.t + t.d) - Math.max(start, t.t);
      g.ms += Math.max(0, overlap);
      // A task spanning several frames shares its forced layout between them.
      g.forcedMs += t.d ? ((t.f ?? 0) * Math.max(0, overlap)) / t.d : 0;
      groups.set(key, g);
    }
  }

  const suspects: Suspect[] = [...groups.values()].map((g) => {
    const share = g.ms ? g.forcedMs / g.ms : 0;
    const kind: SuspectKind = g.kind === "script" && share > 0.3 ? "forced" : g.kind;
    const { forcedMs, ...rest } = g;
    return { ...rest, kind, forced: forcedMs ? Math.round(forcedMs) : undefined, ms: Math.round(g.ms), fix: fixFor(kind, g.name, g.caller, share) };
  });
  if (untraced) {
    suspects.push({
      kind: "untraced", name: "Drawing or small per-frame work", frames: untraced, freezes: untracedFreezes, ms: Math.round(untracedMs),
      fix: fixFor("untraced", "", undefined, 0),
    });
  }
  suspects.sort((a, b) => b.freezes - a.freezes || b.frames - a.frames || b.ms - a.ms);
  return { slow, suspects };
}

