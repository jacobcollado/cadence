// Motion tokens, shared by the probe overlay and the app. The CSS custom
// properties in both stylesheets carry the same values.

export const DUR = { fast: 140, base: 220, slow: 360, count: 720, draw: 900 } as const;

export const EASE = {
  out: "cubic-bezier(0.22, 1, 0.36, 1)",
  inOut: "cubic-bezier(0.65, 0, 0.35, 1)",
} as const;

export const MOTION_CSS = `
  --dur-fast: ${DUR.fast}ms;
  --dur-base: ${DUR.base}ms;
  --dur-slow: ${DUR.slow}ms;
  --dur-draw: ${DUR.draw}ms;
  --ease-out: ${EASE.out};
  --ease-in-out: ${EASE.inOut};
`;

// The home page's intro plays once per session: on the first visit it plays;
// on a refresh, or coming back to the page, it's shown finished. The answer
// is read once per page load and kept, so the visit that plays it isn't cut
// short when the flag is written.
const INTRO = "cadence.intro";
let introSeen: boolean | null = null;
export function introPlayed(): boolean {
  if (introSeen === null) {
    try { introSeen = sessionStorage.getItem(INTRO) === "1"; } catch { introSeen = false; }
  }
  return introSeen;
}
/** Records the intro as played: for this session, and (once this visit's
 *  first render is done) for coming back to the page in this load. */
export function markIntroPlayed(): () => void {
  try { sessionStorage.setItem(INTRO, "1"); } catch {}
  const t = setTimeout(() => { introSeen = true; }, 0);
  return () => clearTimeout(t);
}
/** No intro motion: reduced motion, or the intro already played. */
export function introStill(): boolean {
  return reducedMotion() || introPlayed();
}

export function reducedMotion(): boolean {
  return matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Ease-out cubic, for values counted in JS. */
export function easeOut(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

/** Changing text flips upward: the old line leaves through the top, the new one arrives from below. */
export function flipText(host: HTMLElement, text: string) {
  const current = host.lastElementChild as HTMLElement | null;
  if (current?.textContent === text) return;
  const next = document.createElement("span");
  next.textContent = text;
  host.appendChild(next);
  if (!current || reducedMotion()) {
    current?.remove();
    return;
  }
  const opts = { duration: DUR.base, easing: EASE.out };
  current.style.position = "absolute";
  current.style.left = "0";
  current.style.top = "0";
  current.animate(
    [{ transform: "translateY(0)", opacity: 1 }, { transform: "translateY(-100%)", opacity: 0 }],
    opts,
  ).onfinish = () => current.remove();
  next.animate(
    [{ transform: "translateY(100%)", opacity: 0 }, { transform: "translateY(0)", opacity: 1 }],
    opts,
  );
}

/** Count a number up from zero (or from `from`) into an element. */
export function countUp(el: HTMLElement, to: number, format: (v: number) => string, from = 0) {
  if (reducedMotion() || el.closest("[data-still]")) {
    el.textContent = format(to);
    return;
  }
  const start = performance.now();
  const step = (now: number) => {
    const t = Math.min(1, (now - start) / DUR.count);
    el.textContent = format(from + (to - from) * easeOut(t));
    if (t < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
