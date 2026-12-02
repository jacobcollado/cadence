import { useLayoutEffect, useRef, useState } from "react";
import { introStill } from "../../shared/motion";

// One signal runs down the whole home page. It fades in at the top of the
// page, under the header but never joined to it, comes down the left edge,
// turns into a section's picture at its trace, leaves from the picture's
// right edge, runs down the right edge to the next section's top, back
// across, and down into the next picture. Each leg draws in as its picture
// comes into view.
//
// It's cut into the page, not drawn on it: a groove in the tracks' material,
// lit from above: a faint bevel rim on both sides, so it reads at every
// angle and through every corner, a dark floor centered in it, and a lit lip
// on its lower wall.
// Where it meets a picture it plugs into a port, a small socket set into the
// picture's edge, with the groove running in as a pin.
//
// A picture marks itself with data-signal; the line meets it at the height
// of its [data-signal-y] or first .tl-track inside, or else its middle. A
// picture marked data-signal="fan" (the frame timeline) gets a branch into
// each lane's track, threaded through the lane's name tag on the way; each lane runs on into its readout plate, and the
// plates' branches merge back into one line on the way to the next picture.

const R = 12; // corner radius
const FADE = 160; // px the line takes to fade in at the top
const PW = 10, PH = 16; // port size; it straddles the picture's edge

// The fade in, eased, with a stop every 5px so it shows no bands.
const STOPS = Array.from({ length: FADE / 5 + 1 }, (_, i) => {
  const t = i / (FADE / 5);
  return { at: t, a: t * t * (3 - 2 * t) };
});

type Pt = [number, number];

/** An element's layout box within the host, ignoring transforms: sections
 *  rise into place as they're revealed, and the line must meet where they
 *  land, not where they are mid-rise. */
function box(el: HTMLElement, host: HTMLElement) {
  let x = 0, y = 0;
  let n: HTMLElement | null = el;
  while (n && n !== host) {
    x += n.offsetLeft;
    y += n.offsetTop;
    n = n.offsetParent as HTMLElement | null;
  }
  return { left: x, top: y, right: x + el.offsetWidth, bottom: y + el.offsetHeight, height: el.offsetHeight };
}
type Port = { x: number; y: number; side: "in" | "out"; top?: boolean };
type Leg = { d: string; ports: Port[] };

/** An orthogonal route with rounded corners. */
function route(pts: Pt[]): string {
  const p = pts.filter((q, i) => i === 0 || q[0] !== pts[i - 1][0] || q[1] !== pts[i - 1][1]);
  let d = `M${p[0][0]} ${p[0][1]}`;
  for (let i = 1; i < p.length - 1; i++) {
    const [px, py] = p[i - 1], [x, y] = p[i], [nx, ny] = p[i + 1];
    const k = Math.min(R, Math.hypot(x - px, y - py) / 2, Math.hypot(nx - x, ny - y) / 2);
    d += ` L${x - Math.sign(x - px) * k} ${y - Math.sign(y - py) * k} Q${x} ${y} ${x + Math.sign(nx - x) * k} ${y + Math.sign(ny - y) * k}`;
  }
  const last = p[p.length - 1];
  return `${d} L${last[0]} ${last[1]}`;
}

export function SignalLine() {
  const svg = useRef<SVGSVGElement>(null);
  const [geo, setGeo] = useState<{ w: number; h: number; legs: Leg[] }>({ w: 0, h: 0, legs: [] });
  const [drawn, setDrawn] = useState(0);

  useLayoutEffect(() => {
    const host = svg.current!.parentElement!;
    const anchors = () => [...host.querySelectorAll<HTMLElement>("[data-signal]")];

    const measure = () => {
      const width = host.offsetWidth, height = host.offsetHeight;
      // Near the page's edges: mid-gutter on phones.
      const inset = innerWidth < 720 ? 8 : 1;
      const xL = inset, xR = width - inset;
      const legs: Leg[] = [];
      // Where the last picture's signal left: one exit, or one per lane.
      let exits: { x: number; y: number; port: boolean; down?: boolean }[] = [];
      for (const a of anchors()) {
        const fan = a.dataset.signal === "fan";
        // A thread (How it works) runs through its tags in order, then into
        // its track; the track, not the whole picture, takes the ports.
        const thread = a.dataset.signal === "thread";
        // A pass (the hero) is one tag the line runs straight through: the
        // picture draws its own stretch of groove, so there are no ports.
        const pass = a.dataset.signal === "pass";
        const tags = thread || pass ? [...a.querySelectorAll<HTMLElement>("[data-signal-tag]")].map((t) => box(t, host)) : [];
        // Where the signal goes in: each lane's track for a fan, the track for
        // a thread, else the picture.
        const targets = fan ? [...a.querySelectorAll<HTMLElement>(".tl-row .tl-track")] : thread ? [a.querySelector<HTMLElement>(".tl-track") ?? a] : [a];
        const ins = targets.map((el) => {
          const r = box(el, host);
          const yEl = el.matches(".tl-track") ? el : el.querySelector<HTMLElement>("[data-signal-y], .tl-track") ?? el;
          const yr = box(yEl, host);
          const y = Math.round(yr.top + yr.height / 2);
          // The plate is on the line only where it sits at the lane's end (wide
          // screens); on small screens it's in the name's row and the signal
          // leaves from the lane itself.
          const pEl = fan ? el.closest(".tl-row")?.querySelector<HTMLElement>(".frames-plate") : null;
          const pb = pEl ? box(pEl, host) : null;
          const plate = pb && Math.abs(pb.top + pb.height / 2 - y) < 2 ? pb : null;
          // Likewise the name: on wide screens it's a tag threaded on the branch.
          const hEl = fan ? el.closest(".tl-row")?.querySelector<HTMLElement>(".frames-head") : null;
          const hb = hEl ? box(hEl, host) : null;
          const tag = hb && Math.abs(hb.top + hb.height / 2 - y) < 2 ? hb : null;
          return { l: r.left, r: r.right, y, plate, tag };
        });
        const last = ins[ins.length - 1];
        // A picture beside text (the hero's dial) takes the line from above,
        // through a socket on its top edge, so the line never crosses the copy.
        const fromTop = !fan && a.dataset.signalIn === "top";
        // A branch runs to its tag where there is one, else to the lane's port.
        const reach = (e: (typeof ins)[number]) => (e.tag ? e.tag.left : e.l - PW / 2);
        const end: Pt = [tags.length ? tags[0].left : reach(last), last.y];
        let d: string;
        const ports: Port[] = exits.filter((e) => e.port).map((e) => ({ x: e.x, y: e.y, side: "out" as const, top: e.down }));
        if (fromTop) {
          const r = box(a, host), cx = Math.round(r.left + (r.right - r.left) / 2);
          d = route([[cx, 0], [cx, r.top - PW / 2]]);
          ports.push({ x: cx, y: r.top, side: "in", top: true });
          legs.push({ d, ports });
          // It leaves the same way, straight down from the bottom edge, so its
          // path through the picture is one vertical axis.
          exits = a.dataset.signalOut === "bottom"
            ? [{ x: cx, y: r.bottom, port: true, down: true }]
            : [{ x: last.r, y: last.y, port: true }];
          continue;
        }
        if (!exits.length) {
          d = route([[xL, 0], [xL, last.y], end]);
        } else {
          const top = box((a.closest("section") as HTMLElement | null) ?? a, host).top;
          const [first, ...rest] = exits;
          const off = (e: { port: boolean }) => (e.port ? PW / 2 : 0);
          d = first.down
            ? route([[first.x, first.y + PW / 2], [first.x, top], [xL, top], [xL, last.y], end])
            : route([[first.x + off(first), first.y], [xR, first.y], [xR, top], [xL, top], [xL, last.y], end]);
          // Fan in: the other exits join the trunk on the right as it runs down.
          for (const e of rest) {
            const k = Math.min(R, (xR - e.x - off(e)) / 2);
            d += ` M${e.x + off(e)} ${e.y} L${xR - k} ${e.y} Q${xR} ${e.y} ${xR} ${e.y + k}`;
          }
        }
        // Fan out: the trunk runs on to the last lane; the others branch off it.
        for (const e of ins.slice(0, -1)) {
          const k = Math.min(R, (reach(e) - xL) / 2);
          d += ` M${xL} ${e.y - k} Q${xL} ${e.y} ${xL + k} ${e.y} L${reach(e)} ${e.y}`;
        }
        // Out of each tag's far side and on into its lane.
        for (const e of ins) if (e.tag) d += ` M${e.tag.right} ${e.y} L${e.l - PW / 2} ${e.y}`;
        // A thread: out of each tag into the next, and from the last into the track.
        tags.forEach((t, i) => {
          const next = i + 1 < tags.length ? tags[i + 1].left : pass ? null : last.l - PW / 2;
          if (next !== null) d += ` M${t.right} ${last.y} L${next} ${last.y}`;
        });
        if (!pass) for (const e of ins) ports.push({ x: e.l, y: e.y, side: "in" });
        if (fan) {
          // Each lane's output runs from its track into its readout plate.
          for (const e of ins) {
            if (!e.plate) continue;
            d += ` M${e.r + PW / 2} ${e.y} L${e.plate.left} ${e.y}`;
            ports.push({ x: e.r, y: e.y, side: "out" });
          }
          exits = ins.map((e) => (e.plate ? { x: e.plate.right, y: e.y, port: false } : { x: e.r, y: e.y, port: true }));
        } else if (pass && tags.length) {
          exits = [{ x: tags[tags.length - 1].right, y: last.y, port: false }];
        } else {
          exits = [{ x: last.r, y: last.y, port: true }];
        }
        legs.push({ d, ports });
      }
      setGeo({ w: width, h: height, legs });
    };

    measure();
    // Re-measure when the page or any picture the line plugs into changes
    // size (a picture can resize without the page's own box changing).
    const ro = new ResizeObserver(() => requestAnimationFrame(measure));
    ro.observe(host);
    anchors().forEach((a) => ro.observe(a));
    document.fonts?.ready.then(measure);

    if (introStill()) { setDrawn(Infinity); return () => ro.disconnect(); }
    const list = anchors();
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        const i = list.indexOf(e.target as HTMLElement);
        setDrawn((n) => Math.max(n, i + 1));
        io.unobserve(e.target);
      }
    }, { rootMargin: "0px 0px -15% 0px" });
    list.forEach((a) => io.observe(a));
    return () => { ro.disconnect(); io.disconnect(); };
  }, []);

  const { w, h } = geo;
  return (
    <svg ref={svg} className="signal" width={w} height={h} aria-hidden="true">
      <defs>
        <linearGradient id="signal-fade-ramp" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2={FADE}>
          {STOPS.map((s) => <stop key={s.at} offset={s.at} stopColor="#fff" stopOpacity={s.a} />)}
        </linearGradient>
        <mask id="signal-fade" maskUnits="userSpaceOnUse" x={-20} y={-20} width={w + 40} height={h + 40}>
          <rect x={-20} y={0} width={w + 40} height={h + 20} fill="url(#signal-fade-ramp)" />
        </mask>
        {/* A port's floor: shaded under its top lip, lightening to the bottom. */}
        <linearGradient id="signal-port-floor" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--port-top)" />
          <stop offset="0.3" stopColor="var(--recess)" />
          <stop offset="1" stopColor="var(--well-end)" />
        </linearGradient>
      </defs>
      <g mask="url(#signal-fade)">
        {geo.legs.map((leg, i) => (
          <g key={i} className="signal-leg" data-on={i < drawn || undefined}>
            <path className="groove-rim" d={leg.d} pathLength={1} />
            <path className="groove" d={leg.d} pathLength={1} />
            <path className="groove-catch" d={leg.d} pathLength={1} />
            {leg.ports.map((p, j) => (
              <g key={j} transform={`translate(${p.x} ${p.y})${p.top ? " rotate(90)" : ""}`}>
                <g className="port" data-side={p.side}>
                  <rect x={-PW / 2} y={-PH / 2} width={PW} height={PH} rx={3} fill="url(#signal-port-floor)" />
                  <rect className="port-rim" x={-PW / 2 + 0.5} y={-PH / 2 + 0.5} width={PW - 1} height={PH - 1} rx={2.5} />
                  {/* The pin is the groove itself, carried into the socket. */}
                  <path className="port-pin-rim" d={p.side === "in" ? `M${-PW / 2} 0 H1` : `M-1 0 H${PW / 2}`} />
                  <path className="port-pin" d={p.side === "in" ? `M${-PW / 2} 0 H1` : `M-1 0 H${PW / 2}`} />
                  <path className="port-pin-catch" d={p.side === "in" ? `M${-PW / 2} 1.5 H1` : `M-1 1.5 H${PW / 2}`} />
                </g>
              </g>
            ))}
          </g>
        ))}
      </g>
    </svg>
  );
}
