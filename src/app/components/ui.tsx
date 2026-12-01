import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { encode } from "uqr";
import { countUp, DUR, flipText, reducedMotion } from "../../shared/motion";
import { RATING_LABEL, type Rating } from "../../shared/stats";
import { LEVEL_LABEL, RATING_LEVEL, type Level } from "../../shared/vitals";
import { copyText } from "../lib";
import {
  IconAlertCircle, IconAlertTriangle, IconArrowDown, IconBattery1, IconChartBar, IconCheck, IconChevronDown,
  IconChevronLeft, IconChevronRight, IconChevronsDown, IconCircleCheck, IconCode, IconCopy, IconDeviceDesktop, IconDeviceMobile,
  IconDownload, IconExternalLink, IconFile, IconHandFinger, IconInfoCircle, IconLayout, IconLayoutSidebar, IconLink,
  IconLock, IconMarkdown, IconMoon, IconPencil, IconPlayerPause, IconRepeat, IconStack2, IconStopwatch, IconSun,
  IconTag, IconTerminal2, IconTrash, IconUpload, IconX, type Icon as TablerIcon,
} from "@tabler/icons-react";

// Icons come from Tabler (tabler.io/icons), one outline set for the whole
// site, mapped to the names the app uses. Stroke 2 on Tabler's 24 grid.
const ICONS = {
  back: IconChevronLeft,
  chevron: IconChevronDown,
  forward: IconChevronRight,
  link: IconLink,
  check: IconCheck,
  copy: IconCopy,
  external: IconExternalLink,
  download: IconDownload,
  upload: IconUpload,
  trash: IconTrash,
  compare: IconChartBar,
  sun: IconSun,
  moon: IconMoon,
  info: IconInfoCircle,
  terminal: IconTerminal2,
  phone: IconDeviceMobile,
  repeat: IconRepeat,
  battery: IconBattery1,
  code: IconCode,
  layers: IconStack2,
  tag: IconTag,
  layout: IconLayout,
  drawing: IconPencil,
  sidebar: IconLayoutSidebar,
  steady: IconArrowDown,
  fast: IconChevronsDown,
  idle: IconPlayerPause,
  brief: IconStopwatch,
  manual: IconHandFinger,
  lock: IconLock,
  markdown: IconMarkdown,
  close: IconX,
  file: IconFile,
  device: IconDeviceDesktop,
  // Ratings differ in shape as well as color, so they never rely on color alone.
  smooth: IconCircleCheck,
  uneven: IconAlertTriangle,
  choppy: IconAlertCircle,
} satisfies Record<string, TablerIcon>;

export function Icon({ name, size = 16 }: { name: keyof typeof ICONS; size?: number }) {
  const Glyph = ICONS[name];
  return <Glyph size={size} stroke={2} aria-hidden="true" />;
}

/** Whether the screen is phone-sized (under 760px), kept current. Strips use
 *  it to show a shorter stretch, so their bars stay wide enough to read. */
export function useNarrow(): boolean {
  const q = "(max-width: 759px)";
  const [narrow, setNarrow] = useState(() => matchMedia(q).matches);
  useEffect(() => {
    const mq = matchMedia(q);
    const change = () => setNarrow(mq.matches);
    mq.addEventListener("change", change);
    return () => mq.removeEventListener("change", change);
  }, []);
  return narrow;
}

/** The mark: a dot on an orbit. */
export function Mark({ size = 16 }: { size?: number }) {
  return (
    <svg className="mark" width={(size * 12) / 16} height={(size * 14) / 16} viewBox="2 0 12 14" aria-hidden="true">
      <g className="mark-orbit">
        <path d="M13.2 7.27A5.25 5.25 0 1 1 7.82 2.75" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        <circle cx="11.38" cy="3.98" r="1.9" fill="currentColor" />
      </g>
    </svg>
  );
}

/** A number that counts to its value, from wherever it was. */
export function CountUp({ value, format = (v) => String(Math.round(v)), className }: {
  value: number;
  format?: (v: number) => string;
  className?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const last = useRef(0);
  useEffect(() => {
    if (!ref.current) return;
    countUp(ref.current, value, format, last.current);
    last.current = value;
  }, [value]); // eslint-disable-line react-hooks/exhaustive-deps
  return <span ref={ref} className={className}>{format(0)}</span>;
}

/** Text that flips upward when it changes. */
export function Flip({ text, className }: { text: string; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    if (ref.current) flipText(ref.current, text);
  }, [text]);
  return <span ref={ref} className={`flip ${className ?? ""}`} />;
}

export function Disclosure({ title, count, children, defaultOpen = false }: {
  title: string;
  count?: ReactNode;
  children: ReactNode;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="disclosure">
      <button className="disclosure-btn" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span>{title}</span>
        {count !== undefined && <span className="count num">{count}</span>}
        <Icon name="chevron" />
      </button>
      <div className="disclosure-body" data-open={open || undefined}>
        <div><div className="disclosure-inner">{children}</div></div>
      </div>
    </div>
  );
}

const LEVEL_ICON = { good: "smooth", warn: "uneven", bad: "choppy" } as const;

/** A status as a tag: shape, color and word together, never color alone. */
export function StatusTag({ level, label, size = 24 }: { level: Level; label?: string; size?: 24 | 28 }) {
  return (
    <span className="rating" data-level={level} data-size={size}>
      <Icon name={LEVEL_ICON[level]} size={size === 28 ? 14 : 12} />
      {label ?? LEVEL_LABEL[level]}
    </span>
  );
}

/** How a stretch of frames felt. */
/** In place of a rating, for a section on screen too briefly to judge: the
 *  same tag shape, with a stopwatch and a dashed outline, since nothing was graded. */
export function BriefTag() {
  return <span className="rating brief-tag"><Icon name="brief" size={12} />Too brief</span>;
}

export function RatingTag({ rating, size = 24 }: { rating: Rating; size?: 24 | 28 }) {
  return <StatusTag level={RATING_LEVEL[rating]} label={RATING_LABEL[rating]} size={size} />;
}

/** Just the icon, where a row already names what it's rating. */
export function StatusIcon({ level, size = 14 }: { level: Level; size?: number }) {
  return <span className="status-icon" data-level={level}><Icon name={LEVEL_ICON[level]} size={size} /></span>;
}

/** A bar that grows from zero to its width once it's on screen. */
export function Bar({ value, rating, level, delay = 0, className = "bar", color }: {
  value: number;
  rating?: Rating;
  level?: Level;
  delay?: number;
  className?: string;
  color?: string;
}) {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => requestAnimationFrame(() => setShown(true)));
    return () => cancelAnimationFrame(id);
  }, []);
  return (
    <div
      className={className}
      data-rating={rating}
      data-level={level}
      style={{ width: shown ? `${Math.max(1, Math.min(100, value * 100))}%` : 0, transitionDelay: `${delay}ms`, background: color }}
    />
  );
}

export function Qr({ text }: { text: string }) {
  const { data, size } = encode(text, { ecc: "M", border: 0 });
  let d = "";
  data.forEach((row, y) => row.forEach((on, x) => { if (on) d += `M${x} ${y}h1v1h-1z`; }));
  return (
    <svg className="qr" viewBox={`0 0 ${size} ${size}`} shapeRendering="crispEdges" role="img" aria-label={`QR code for ${text}`}>
      <path d={d} fill="#1a1a1a" />
    </svg>
  );
}

/** A copy button: its icon alone, named by a tooltip on hover and focus,
 *  which (like the icon, to a check) confirms the copy for a moment. */
export function CopyButton({ text, label = "Copy link", className = "btn btn-secondary", icon = "link", disabled, onCopy }: {
  text: () => string | Promise<string>;
  label?: string;
  className?: string;
  icon?: keyof typeof ICONS;
  disabled?: boolean;
  onCopy?: () => void;
}) {
  const [done, setDone] = useState(false);
  const timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);
  const copy = async () => {
    await copyText(await text());
    onCopy?.();
    setDone(true);
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setDone(false), 1600);
  };
  // Both icons stay stacked in one cell; the copy one gives way to the check.
  return (
    <button
      className={`${className} icon-only`}
      onClick={copy}
      disabled={disabled}
      data-done={done || undefined}
      data-tip={done ? "Copied" : label}
      aria-label={done ? "Copied" : label}
    >
      <span className="copy-swap">
        <span className="copy-state" aria-hidden="true"><Icon name={icon} size={14} /></span>
        <span className="copy-state" aria-hidden="true"><Icon name="check" size={14} /></span>
      </span>
    </button>
  );
}

/**
 * A small raised card about something on the page, placed beside its anchor
 * and rendered into the body, so tables and animated containers can't clip it.
 * It closes on a tap elsewhere, Escape or scroll.
 */
/**
 * A floating panel's life: mounted while open and for one exit animation
 * after, so it can close back into its trigger instead of vanishing.
 */
export function usePresence(ms: number = DUR.base) {
  const [mounted, setMounted] = useState(false);
  const [closing, setClosing] = useState(false);
  const timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);
  const show = () => { clearTimeout(timer.current); setClosing(false); setMounted(true); };
  const hide = (instant = false) => {
    clearTimeout(timer.current);
    if (instant || reducedMotion()) { setMounted(false); setClosing(false); return; }
    setClosing(true);
    timer.current = window.setTimeout(() => { setMounted(false); setClosing(false); }, ms);
  };
  return { mounted, open: mounted && !closing, closing, show, hide };
}

function useCard<T extends HTMLElement>() {
  // Where the card sits, which side of its trigger, and the trigger's center
  // within it, so it opens out of the trigger and closes back into it.
  const [at, setAt] = useState<{ x: number; y: number; up: boolean; ox: number }>({ x: 0, y: 0, up: false, ox: 0 });
  const { mounted, open, closing, show: mount, hide } = usePresence(DUR.fast);
  const anchor = useRef<T>(null);
  const id = useId();
  const show = () => {
    const r = anchor.current!.getBoundingClientRect();
    const up = r.bottom + 220 > innerHeight && r.top > 240;
    const x = Math.max(16, Math.min(r.left + r.width / 2 - 140, innerWidth - 296));
    setAt({ x, y: up ? r.top - 8 : r.bottom + 8, up, ox: r.left + r.width / 2 - x });
    mount();
  };
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => !anchor.current?.contains(e.target as Node) && hide();
    const key = (e: KeyboardEvent) => e.key === "Escape" && hide();
    // Its place was measured from the trigger, so once the page moves it goes at once.
    const scrolled = () => hide(true);
    addEventListener("pointerdown", away);
    addEventListener("keydown", key);
    addEventListener("scroll", scrolled, { passive: true, capture: true });
    return () => {
      removeEventListener("pointerdown", away);
      removeEventListener("keydown", key);
      removeEventListener("scroll", scrolled, { capture: true });
    };
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  // Mouse opens on hover; touch and keyboard open on press.
  const handlers = {
    onPointerEnter: (e: React.PointerEvent) => e.pointerType === "mouse" && show(),
    onPointerLeave: (e: React.PointerEvent) => e.pointerType === "mouse" && hide(),
    onClick: (e: React.MouseEvent) => {
      e.stopPropagation();
      if (open) hide();
      else show();
    },
  };
  const card = (title: string, children: ReactNode) => mounted && createPortal(
    <div role="tooltip" id={id} className="info-tip" data-up={at.up || undefined} data-closing={closing || undefined}
      style={{ left: at.x, top: at.y, transformOrigin: `${at.ox}px ${at.up ? "100%" : "0"}` }}>
      <div className="info-title">{title}</div>
      <div className="info-body">{children}</div>
    </div>,
    document.body,
  );
  return { anchor, open, id, handlers, card };
}

/** An "i" that opens a card about the title beside it, on hover or tap. */
export function Info({ title, children }: { title: string; children: ReactNode }) {
  const { anchor, open, id, handlers, card } = useCard<HTMLButtonElement>();
  return (
    <>
      <button
        ref={anchor}
        type="button"
        className="info-btn"
        aria-label={`About ${title.toLowerCase()}`}
        aria-expanded={open}
        aria-describedby={open ? id : undefined}
        {...handlers}
      >
        <Icon name="info" size={14} />
      </button>
      {card(title, children)}
    </>
  );
}

/** A whole tile that opens a card about itself on hover or tap. */
export function InfoTile({ title, info, className, children }: { title: string; info: ReactNode; className?: string; children: ReactNode }) {
  const { anchor, open, id, handlers, card } = useCard<HTMLButtonElement>();
  return (
    <>
      <button
        ref={anchor}
        type="button"
        className={className}
        aria-expanded={open}
        aria-describedby={open ? id : undefined}
        data-open={open || undefined}
        {...handlers}
      >
        {children}
      </button>
      {card(title, info)}
    </>
  );
}

export interface Zone {
  /** Upper edge of the zone, in the same unit as the bar. */
  to: number;
  level: Level;
  label?: string;
}

/**
 * Thresholds as a color-coded bar: each zone in its status color with its
 * word under it, the cutoffs labeled, and an optional marker for this run.
 */
export function ZoneBar({ zones, min = 0, max, format, marker, markerLabel }: {
  zones: Zone[];
  /** Where the bar starts, when the low end isn't worth the room. */
  min?: number;
  max: number;
  format: (v: number) => string;
  marker?: number;
  markerLabel?: string;
}) {
  const range = max - min;
  const pct = (v: number) => `${((Math.min(max, Math.max(min, v)) - min) / range) * 100}%`;
  let from = min;
  const spans = zones.map((z) => {
    const s = { ...z, from, to: Math.min(z.to, max) };
    from = s.to;
    return s;
  });
  return (
    <div className="zone" data-marked={marker !== undefined || undefined}>
      {marker !== undefined && (
        <div className="zone-marker" data-edge={(marker - min) / range < 0.15 ? "start" : (marker - min) / range > 0.85 ? "end" : undefined} style={{ left: pct(marker) }}>
          <span className="zone-marker-label num">{markerLabel ?? format(marker)}</span>
        </div>
      )}
      <div className="zone-track">
        {spans.map((z) => (
          <div key={z.from} className="zone-seg" data-level={z.level} style={{ width: `${((z.to - z.from) / range) * 100}%` }} />
        ))}
      </div>
      <div className="zone-key">
        {spans.map((z, i) => (
          <div key={z.from} className="zone-key-row">
            <i className="zone-swatch" data-level={z.level} />
            <span>{z.label ?? LEVEL_LABEL[z.level]}</span>
            <span className="num">{i === 0 ? `Under ${format(z.to)}` : i === spans.length - 1 ? `Over ${format(z.from)}` : `${format(z.from)} to ${format(z.to)}`}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/** A device name from the probe ("iPhone · Safari 26.0") as its two parts. */
export function splitName(name: string): { device: string; browser: string } {
  const [device, ...rest] = name.split(" · ");
  return { device, browser: rest.join(" ") };
}

/** Labeled fields: a small muted label over each value, set as spaced columns. */
export function Fields({ items }: { items: [string, ReactNode][] }) {
  return (
    <dl className="fields">
      {items.map(([k, v]) => (
        <div key={k}>
          <dt>{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  );
}

/**
 * A score out of 100 as a ring, the way Lighthouse draws it: the arc fills to
 * the score in its band's color, with the number inside. Both count up from
 * zero when it appears.
 */
export function ScoreRing({ score, size = 32 }: { score: number; size?: number }) {
  const level = score >= 90 ? "good" : score >= 50 ? "warn" : "bad";
  const stroke = size >= 48 ? 4 : 3;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => requestAnimationFrame(() => setShown(true)));
    return () => cancelAnimationFrame(id);
  }, []);
  return (
    <span className="score" data-level={level} data-large={size >= 48 || undefined} data-small={size <= 28 || undefined} style={{ width: size, height: size }} role="img" aria-label={`Score ${score} of 100, ${LEVEL_LABEL[level]}`}>
      <svg viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle className="score-track" cx={size / 2} cy={size / 2} r={r} strokeWidth={stroke} />
        <circle
          className="score-arc"
          cx={size / 2} cy={size / 2} r={r} strokeWidth={stroke}
          strokeDasharray={c}
          strokeDashoffset={shown ? c * (1 - score / 100) : c}
        />
      </svg>
      <CountUp className="score-num num" value={shown ? score : 0} />
    </span>
  );
}
