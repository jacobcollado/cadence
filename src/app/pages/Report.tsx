import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import type { Run } from "../../shared/run";
import { LOADS } from "../../shared/run";
import {
  choppyBelow, computeStats, diagnose, FREEZE, MIN_SECTION_TIME, MODE_LABEL, type RunStats, type SectionStats,
} from "../../shared/stats";
import { Bar, BriefTag, CopyButton, Icon, Info, RatingTag, ScoreRing, splitName, StatusIcon, StatusTag, usePresence, ZoneBar } from "../components/ui";
import { scores } from "../../shared/score";
import { heapMissing, LEVEL_LABEL, memory, pageLoad, type Level, type MemoryReport, type Metric } from "../../shared/vitals";
import { Timeline } from "../components/Timeline";
import { TopBar } from "../components/TopBar";
import { reportMarkdown } from "../markdown";
import { sectionCause, type SectionCause } from "../../shared/suspects";
import { decodeRun, dismissSavedNote, download, pathOf, saveRun, savedNoteSeen, when } from "../lib";
import { reducedMotion } from "../../shared/motion";

type State = { run: Run; stats: RunStats } | { error: string } | null;

export function Report() {
  const data = location.hash.slice(1);
  const [state, setState] = useState<State>(null);

  useEffect(() => {
    if (!data) return setState({ error: "This link doesn't include a run." });
    decodeRun(data)
      .then((run) => {
        // Example reports from the home page stay out of the visitor's own runs.
        if (!new URLSearchParams(location.search).has("example")) saveRun(run, data);
        setState({ run, stats: computeStats(run) });
      })
      .catch(() => setState({ error: "This link doesn't hold a readable run. It may have been cut short when it was copied." }));
  }, [data]);

  return (
    <div className="shell">
      <TopBar />
      <div className="rails report">
        {state && "error" in state && (
          <section className="report-sec">
            <div className="recess empty enter">
              <strong>Couldn't open this report</strong>
              {state.error}
            </div>
          </section>
        )}
        {state && "run" in state && <ReportBody run={state.run} stats={state.stats} />}
      </div>
    </div>
  );
}

/** One thing to fix, scroll or load, ranked with the rest. */
type Fix =
  | { kind: "section"; key: string; s: SectionStats; cause: SectionCause; weight: number }
  | { kind: "metric"; key: string; m: Metric; level: Level; fix: string; weight: number }
  | { kind: "memory"; key: string; mem: MemoryReport; fix: string; weight: number };

const LOAD_FIX: Record<string, string> = {
  lcp: "Show the main image or heading sooner: preload it with `fetchpriority=\"high\"`, serve it in AVIF or WebP at its displayed size, and never lazy-load it.",
  cls: "Reserve space for images, embeds and ads with `width` and `height` or `aspect-ratio`, and load fonts with a size-matched fallback so text doesn't jump.",
  fcp: "Inline the CSS for the first screen, `defer` scripts it doesn't need, and preload the main font.",
  ttfb: "The server is slow to send anything. Cache the page at the edge or serve it static.",
  inp: "Answer taps first, then yield with `scheduler.yield()` before heavy work.",
  nodes: "Trim the page's elements: render long lists virtually, drop wrapper elements, and build menus and tabs only when opened.",
};
const MEMORY_FIX = "Remove listeners, timers and observers when elements leave the page, and cap caches and lists that grow while scrolling.";

/** Everything worth fixing, the biggest gain first: sections that dragged
 *  while scrolling (a freeze counts as five dropped frames), then poor page
 *  load measures, then ones that need work, then memory that kept growing. */
function fixes(run: Run, stats: RunStats, metrics: Metric[], mem: MemoryReport | null): Fix[] {
  const out: Fix[] = [];
  // Rated sections that weren't smooth, and brief ones that froze.
  for (const s of stats.sections) {
    const judged = s.time >= MIN_SECTION_TIME;
    if (judged ? s.rating === "smooth" : !s.freezes) continue;
    out.push({ kind: "section", key: `s${s.index}`, s, cause: sectionCause(run, stats, s), weight: 1000 + s.freezes * 5 + s.dropped });
  }
  for (const m of metrics) {
    if (!m.level || m.level === "good" || !LOAD_FIX[m.key]) continue;
    out.push({ kind: "metric", key: m.key, m, level: m.level, fix: LOAD_FIX[m.key], weight: m.level === "bad" ? 500 : 100 });
  }
  if (mem && mem.level !== "good") out.push({ kind: "memory", key: "mem", mem, fix: MEMORY_FIX, weight: 50 });
  return out.sort((a, b) => b.weight - a.weight);
}

const SUSPECT_ICON = { script: "code", forced: "layout", layout: "layout", untraced: "drawing" } as const;

function ReportBody({ run, stats }: { run: Run; stats: RunStats }) {
  const [highlight, setHighlight] = useState<number | null>(null);
  const [pinned, setPinned] = useState<number | null>(null);
  const cause = diagnose(run, stats);
  const metrics = pageLoad(run);
  const mem = memory(run);
  const sc = scores(stats, metrics, mem);
  const name = splitName(run.device.name);
  const flags = runFlags(run);
  const list = fixes(run, stats, metrics, mem);
  const [open, setOpen] = useState<string | null>(list[0]?.key ?? null);
  const frames = useRef<HTMLElement>(null);

  // Show a section's frames in the timeline, and bring the timeline into view.
  const show = (i: number) => {
    setPinned(i);
    setHighlight(i);
    frames.current?.scrollIntoView({ behavior: reducedMotion() ? "auto" : "smooth", block: "center" });
  };

  const graded = metrics.filter((m) => m.level);
  const rough = stats.judged.filter((x) => x.rating !== "smooth").length;
  const sectionSummary = stats.judged.length ? (rough ? `${rough} of ${stats.judged.length} not smooth` : `All ${stats.judged.length} smooth`) : "None long enough to rate";
  const poorLoad = graded.filter((m) => m.level !== "good").length;
  const loadSummary = !graded.length ? "Not reported" : poorLoad ? `${poorLoad} to improve` : "All good";

  return (
    <>
      <section className="report-sec report-top">
        <header className="report-head enter">
          <div className="report-title">
            <div className="report-name">
              <ScoreRing score={sc.overall} size={56} />
              <div>
                <h1 className="subtitle" style={{ viewTransitionName: `name-${run.id}` }}>{name.device}</h1>
                <p className="report-page">{pathOf(run.url)} · {MODE_LABEL[run.mode]} · {when(run.at)}</p>
              </div>
            </div>
            {flags.length > 0 && (
              <div className="report-flags">
                {flags.map((f) => (
                  <span key={f.label} className="flag">
                    {f.label}
                    <Info title={f.label}><p>{f.text}</p></Info>
                  </span>
                ))}
              </div>
            )}
          </div>
          <div className="actions">
            <DeviceButton run={run} />
            <CopyButton text={() => reportMarkdown(run, stats, cause, metrics, mem, sc, location.href)} label="Copy as Markdown" icon="markdown" />
            <CopyButton text={() => location.href} />
          </div>
        </header>
        <p className="verdict-text enter">{stats.sentence}</p>
        <SavedNote />
      </section>

      <section className="report-sec">
        {list.length > 0 ? (
          <section className="card block fix-first enter">
            <div className="block-head">
              <div className="block-title"><h2 className="h2">Fix first</h2></div>
              <span className="note">Biggest gain first</span>
            </div>
            {!run.support.loaf && list.some((f) => f.kind === "section") && (
              <p className="note fix-note">{run.device.browser} doesn't report which code ran, so scroll fixes can't name it. Run the same pass in Chrome, Edge or another Chromium browser to see the code.</p>
            )}
            <ol className="problems">
              {list.map((f, i) => (
                <FixItem key={f.key} fix={f} rank={i + 1} run={run} open={open === f.key} onToggle={() => setOpen(open === f.key ? null : f.key)} onShow={show} />
              ))}
            </ol>
          </section>
        ) : (
          <div className="all-clear enter">
            <StatusIcon level="good" />
            <p>{stats.rating === "smooth" && !stats.freezes && stats.judged.length
              ? `Nothing to fix: every section held ${run.hz} Hz${graded.length ? " and page load is good" : ""}.`
              : `No section was on screen long enough to rate, so there's too little to judge. ${stats.sentence}`}</p>
          </div>
        )}
      </section>

      <section className="report-sec" id="frames" ref={frames}>
        <Frames run={run} stats={stats} highlight={highlight} />
      </section>

      <section className="report-sec rep-more">
        <Part id="sections" title="Sections" summary={sectionSummary}>
          <Sections run={run} stats={stats} highlight={highlight} setHighlight={setHighlight} pinned={pinned} setPinned={setPinned} />
        </Part>
        <Part id="load" title="Page load" summary={loadSummary}>
          <PageLoad metrics={metrics} />
        </Part>
        <Part id="memory" title="Memory" summary={mem ? (mem.level === "good" ? "Steady" : "Growing") : "Not measured"}>
          <MemoryCard run={run} m={mem} />
        </Part>
      </section>
    </>
  );
}

/** One fix: a row with its rank, what it is and the main lead, opening to
 *  the evidence, the code behind it and the change to make. */
function FixItem({ fix: f, rank, run, open, onToggle, onShow }: {
  fix: Fix; rank: number; run: Run; open: boolean; onToggle: () => void; onShow: (i: number) => void;
}) {
  const title = f.kind === "section" ? f.s.label : f.kind === "metric" ? f.m.name : "Memory";
  const top = f.kind === "section" ? f.cause.suspects[0] : undefined;
  const lead = f.kind === "section"
    ? (top && top.kind !== "untraced" ? top.name : f.s.freezes ? `Froze ${f.s.freezes === 1 ? "once" : `${f.s.freezes} times`}` : `${Math.round(f.s.fps)} fps`)
    : f.kind === "metric" ? f.m.display : "Growing";
  const tag = f.kind === "section"
    ? <RatingTag rating={f.s.rating} />
    : <StatusTag level={f.kind === "metric" ? f.level : "warn"} label={f.kind === "metric" ? undefined : "Growing"} />;
  return (
    <li className="problem" data-open={open || undefined}>
      <button className="problem-row" aria-expanded={open} onClick={onToggle}>
        <span className="problem-rank num">{rank}</span>
        <span className="problem-name">{title}</span>
        {tag}
        <span className="problem-lead">{top && top.kind !== "untraced" ? <code>{lead}</code> : lead}</span>
        <Icon name="chevron" size={16} />
      </button>
      <div className="disclosure-body" data-open={open || undefined}>
        <div>
          <div className="problem-body">
            {f.kind === "section" && <>
              <p className="problem-facts num">
                {[
                  f.s.freezes ? `Froze ${f.s.freezes === 1 ? "once" : `${f.s.freezes} times`}, longest ${Math.round(f.s.worst)} ms` : `Longest frame ${Math.round(f.s.worst)} ms`,
                  `${f.s.dropped} dropped frame${f.s.dropped === 1 ? "" : "s"}`,
                  `${Math.round(f.s.fps)} of ${run.hz} fps`,
                ].join(" · ")}
              </p>
              {f.cause.suspects.length > 0 && (
                <ul className="suspects">
                  {f.cause.suspects.slice(0, 3).map((x) => (
                    <li key={`${x.kind} ${x.name} ${x.url ?? ""} ${x.caller ?? ""}`} className="suspect">
                      <span className="suspect-icon"><Icon name={SUSPECT_ICON[x.kind]} size={14} /></span>
                      <div className="suspect-main">
                        <div className="suspect-head">
                          {x.kind === "untraced" ? <span className="suspect-name-text">{x.name}</span> : <code className="suspect-name">{x.name}</code>}
                          {x.file && <span className="suspect-file" title={x.url}>{x.file}</span>}
                          <span className="suspect-share num">{x.frames} of {f.cause.slow} slow frames{x.freezes ? `, ${x.freezes === f.s.freezes ? "all" : x.freezes} of ${f.s.freezes} freezes` : ""}</span>
                        </div>
                        <p className="suspect-meta">
                          {[x.caller, x.kind === "forced" && x.forced ? `forced ${x.forced} ms of layout` : undefined, x.kind !== "untraced" ? `${x.ms} ms` : undefined].filter(Boolean).join(" · ")}
                        </p>
                        <p className="suspect-fix">{withCode(x.fix)}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
              <button className="btn btn-secondary problem-go" onClick={() => onShow(f.s.index)}>Show frames</button>
            </>}
            {f.kind !== "section" && <>
              <p className="problem-facts">{f.kind === "metric" ? f.m.what : f.mem.text}</p>
              <p className="suspect-fix">{withCode(f.fix)}</p>
            </>}
          </div>
        </div>
      </div>
    </li>
  );
}

/** A deeper part of the report, folded to one row (title and a summary)
 *  until tapped. */
function Part({ id, title, summary, children }: { id: string; title: string; summary: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="rep-part" id={id} data-open={open || undefined}>
      <button className="rep-fold-btn" aria-expanded={open} aria-controls={`${id}-body`} onClick={() => setOpen(!open)}>
        <span className="rep-fold-title">{title}</span>
        <span className="rep-fold-summary">{summary}</span>
        <Icon name="chevron" size={16} />
      </button>
      <div className="disclosure-body" id={`${id}-body`} data-open={open || undefined}><div>{children}</div></div>
    </div>
  );
}

/** Every frame of the run, with the sections over it. */
function Frames({ run, stats, highlight }: { run: Run; stats: RunStats; highlight: number | null }) {
  const budget = Math.round(stats.interval);
  const lane = run.support.loaf && run.tasks.length > 0;
  return (
    <section className="card block">
      <div className="block-head">
        <div className="block-title title-row">
          <h2 className="h2">Frames</h2>
          <Info title="Reading the frames">
            <p>Every frame of the run, left to right. A taller bar took longer to draw.</p>
            <p>Above the {budget} ms line a frame missed its refresh and turns amber. Past {FREEZE} ms it froze and turns red. Dark marks along the bottom are where the main thread was busy.</p>
            <p>Pick a section in Fix first or the table to light up its frames.</p>
          </Info>
        </div>
        <div className="legend">
          <span><i className="swatch" style={{ background: "var(--data)" }} />On time</span>
          <span><i className="swatch" style={{ background: "var(--warn)" }} />Late</span>
          <span><i className="swatch" style={{ background: "var(--bad)" }} />Freeze over {FREEZE} ms</span>
          {lane && <span><i className="swatch" style={{ background: "var(--ink-2)" }} />Busy main thread</span>}
        </div>
      </div>
      <Timeline run={run} stats={stats} highlight={highlight} />
    </section>
  );
}

/** Every section, worst first: what to look at sits at the top. */
function Sections({ run, stats, highlight, setHighlight, pinned, setPinned }: {
  run: Run;
  stats: RunStats;
  highlight: number | null;
  setHighlight: (i: number | null) => void;
  pinned: number | null;
  setPinned: (i: number | null) => void;
}) {
  const order = { choppy: 0, uneven: 1, smooth: 2 } as const;
  const rows = stats.sections
    .filter((s) => s.frames > 0)
    .sort((a, b) => {
      const ja = a.time >= MIN_SECTION_TIME, jb = b.time >= MIN_SECTION_TIME;
      if (ja !== jb) return ja ? -1 : 1;
      return order[a.rating] - order[b.rating] || b.freezes - a.freezes || b.dropped - a.dropped || a.index - b.index;
    });
  if (!rows.length) return null;
  const pin = (i: number) => {
    const next = pinned === i ? null : i;
    setPinned(next);
    setHighlight(next);
  };
  return (
    <section className="card block">
      <div className="block-head">
        <div className="block-title title-row">
          <h2 className="h2">Sections</h2>
          <Info title="Sections">
            <p>The parts of the page, found from its landmarks and headings, worst first. Each frame counts toward the section crossing the middle of the screen when it was drawn.</p>
            <p>Tap a section, or hover it, to see its frames in the chart above. Tap it again to clear.</p>
          </Info>
        </div>
      </div>
      <div className="table-scroll">
        <table className="table sec-table">
          <thead>
            <tr>
              <th>Section</th>
              <th><span className="th-info">Rating<RatingInfo hz={run.hz} /></span></th>
              <th>Frame rate</th>
              <th className="r wide">Dropped</th>
              <th className="r wide">Freezes</th>
              <th className="r wide">Longest</th>
              <th className="r wide">On screen</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((s, i) => {
              const judged = s.time >= MIN_SECTION_TIME;
              return (
                <tr
                  key={s.index}
                  data-dim={!judged || undefined}
                  data-on={highlight === s.index || undefined}
                  data-pinned={pinned === s.index || undefined}
                  tabIndex={0}
                  aria-label={`${s.label}: show its frames in the chart`}
                  onPointerEnter={(e) => e.pointerType === "mouse" && setHighlight(s.index)}
                  onPointerLeave={(e) => e.pointerType === "mouse" && setHighlight(pinned)}
                  onClick={() => pin(s.index)}
                  onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), pin(s.index))}
                >
                  <td className="clip">{s.label}</td>
                  <td>{judged ? <RatingTag rating={s.rating} /> : <BriefTag />}</td>
                  <td>
                    <div className="fps-cell">
                      <Bar value={s.fps / run.hz} rating={judged ? s.rating : undefined} delay={i * 40} />
                      <span className="num r">{Math.round(s.fps)}</span>
                    </div>
                  </td>
                  <td className="r num wide" data-zero={s.dropped === 0 || undefined}>{s.dropped}</td>
                  <td className="r num wide" data-zero={s.freezes === 0 || undefined}>{s.freezes}</td>
                  <td className="r num wide">{Math.round(s.worst)} ms</td>
                  <td className="r num wide">{(s.time / 1000).toFixed(1)} s</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

/**
 * Shown once, on the first report: runs live in this browser only, and the
 * link is the way to keep one. Folds open on arrival and away when dismissed.
 */
function SavedNote() {
  const [shown] = useState(() => !savedNoteSeen() && !new URLSearchParams(location.search).has("example"));
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!shown) return;
    const id = requestAnimationFrame(() => setOpen(true));
    return () => cancelAnimationFrame(id);
  }, [shown]);
  if (!shown) return null;
  const close = () => {
    setOpen(false);
    dismissSavedNote();
  };
  return (
    <div className="saved-fold" data-open={open || undefined} aria-hidden={!open}>
      <div>
        <div className="saved-note" role="note">
          <span className="saved-icon"><Icon name="info" size={16} /></span>
          <p>Saved in this browser only. Copy the link to keep it anywhere.</p>
          <div className="saved-actions">
            <CopyButton text={() => location.href} className="tag-btn" />
            <button className="icon-btn" aria-label="Dismiss" onClick={close}><Icon name="close" size={14} /></button>
          </div>
        </div>
      </div>
    </div>
  );
}

function memoryMissing(run: Run): string {
  return heapMissing(run) || "Memory wasn't measured on this run.";
}

/** Device details in a floating panel: context, not a result. */
function DeviceButton({ run }: { run: Run }) {
  const { mounted, open, closing, show, hide } = usePresence();
  const wrap = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => !wrap.current?.contains(e.target as Node) && hide();
    const key = (e: KeyboardEvent) => e.key === "Escape" && hide();
    addEventListener("pointerdown", away);
    addEventListener("keydown", key);
    return () => {
      removeEventListener("pointerdown", away);
      removeEventListener("keydown", key);
    };
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  // The panel grows out of the button wherever the layout puts it (its right
  // edge on desktop, full width on phones), and shrinks back into it.
  useLayoutEffect(() => {
    if (!mounted || closing) return;
    const b = button.current!.getBoundingClientRect(), p = panel.current!.getBoundingClientRect();
    panel.current!.style.transformOrigin = `${b.left + b.width / 2 - p.left}px ${b.top + b.height / 2 - p.top}px`;
  }, [mounted, closing]);
  return (
    <div className="popover-wrap" ref={wrap}>
      <button ref={button} className="btn btn-secondary btn-icon-l" aria-expanded={open} onClick={() => (open ? hide() : show())}>
        <Icon name="info" size={14} />Details
      </button>
      {mounted && (
        <div ref={panel} className="popover" role="dialog" aria-label="Details" data-closing={closing || undefined}>
          <DevicePanel run={run} />
        </div>
      )}
    </div>
  );
}

function PageLoad({ metrics }: { metrics: Metric[] }) {
  const counts = (["bad", "warn", "good"] as Level[])
    .map((l) => [l, metrics.filter((m) => m.level === l).length] as const)
    .filter(([, n]) => n > 0);
  return (
    <section className="card block">
      <div className="block-head">
        <div className="block-title title-row">
          <h2 className="h2">Page load</h2>
          <Info title="Page load">
            <p>Measured from when this tab first loaded the site.</p>
            <p>Graded on Core Web Vitals, the thresholds Google publishes from real-user data, and on Lighthouse for page size. Each bar marks where good ends and poor begins.</p>
          </Info>
        </div>
        <div className="legend">
          {counts.map(([l, n]) => (
            <span key={l} className="num"><StatusIcon level={l} size={12} />{n} {LEVEL_LABEL[l].toLowerCase()}</span>
          ))}
        </div>
      </div>
      <div className="metrics">
        {metrics.map((m, i) => <MetricRow key={m.key} m={m} delay={i * 40} />)}
      </div>
    </section>
  );
}

/** What a metric measures, why it matters, its scale and where this run landed. */
function MetricInfo({ m }: { m: Metric }) {
  return (
    <>
      <p>{m.what}</p>
      <p>{m.why}</p>
      {m.good !== undefined && (
        <ZoneBar
          zones={[{ to: m.good, level: "good" }, { to: m.poor!, level: "warn" }, { to: m.poor! * 1.5, level: "bad" }]}
          max={m.poor! * 1.5}
          format={m.format}
          marker={m.value}
        />
      )}
      {m.value !== undefined && m.level && <p className="info-run">{runVerdict(m)}</p>}
    </>
  );
}

function MetricRow({ m, delay }: { m: Metric; delay: number }) {
  return (
    <div className="metric">
      <div className="metric-name title-row">
        <span>{m.name}</span>
        <Info title={m.name}><MetricInfo m={m} /></Info>
      </div>
      {m.value === undefined ? (
        <div className="metric-missing">{m.missing}</div>
      ) : (
        <>
          <div className="metric-scale">{m.good !== undefined && <Scale m={m} delay={delay} />}</div>
          <div className="metric-value num">{m.display}</div>
          <div className="metric-status">{m.level && <StatusTag level={m.level} />}</div>
        </>
      )}
    </div>
  );
}

/** The value on a track, with the good and poor thresholds marked under it. */
function Scale({ m, delay }: { m: Metric; delay: number }) {
  const max = m.poor! * 1.6;
  const at = (v: number) => Math.min(1, v / max);
  return (
    <div className="scale">
      <div className="scale-track">
        <Bar value={Math.max(0.01, at(m.value!))} level={m.level === "good" ? undefined : m.level} delay={delay} />
      </div>
      {[m.good!, m.poor!].map((t) => (
        <span key={t} className="scale-tick num" style={{ left: `${at(t) * 100}%` }}>{m.format(t)}</span>
      ))}
    </div>
  );
}

function MemoryCard({ run, m }: { run: Run; m: MemoryReport | null }) {
  return (
    <section className="card block">
      <div className="block-head">
        <div className="block-title title-row">
          <h2 className="h2">Memory</h2>
          <Info title="Memory">
            <p>Two signs of a leak, sampled twice a second: the JavaScript heap, which is what the page's scripts hold on to, and the number of elements on the page.</p>
            <p>Some rise and fall is normal. Memory that only climbs is a leak, and on phones it ends with the tab reloading. Growing means the heap rose more than 10 MB, or the page gained more than 500 elements, and either rose by more than a fifth.</p>
            <p>Chromium browsers give pages only a rounded heap figure that they rarely refresh. When it doesn't move, Cadence leaves it out rather than call it steady.</p>
          </Info>
        </div>
        {m && <StatusTag level={m.level} label={m.level === "good" ? "Steady" : "Growing"} />}
      </div>
      {!m ? (
        <p className="cause">{memoryMissing(run)}</p>
      ) : (
        <>
          <p className="cause">{m.text}</p>
          {m.heap && <Spark title="Heap" samples={m.heap.samples} format={(v) => `${v.toFixed(1)} MB`} />}
          {m.nodes && <Spark title="Page elements" samples={m.nodes.samples} format={(v) => Math.round(v).toLocaleString()} />}
          {!m.heap && m.heapNote && <p className="note mem-note">{m.heapNote}</p>}
        </>
      )}
    </section>
  );
}

function signed(v: string): string {
  return v.startsWith("-") ? v : `+${v}`;
}

/** One measure over the run. Hover to read any point. */
function Spark({ title, samples, format }: { title: string; samples: [number, number][]; format: (v: number) => string }) {
  const W = 400, H = 96;
  const wrap = useRef<HTMLDivElement>(null);
  const [hover, setHover] = useState<number | null>(null);
  const t0 = samples[0][0], span = samples[samples.length - 1][0] - t0 || 1;
  const vs = samples.map(([, v]) => v);
  const lo = Math.min(...vs) * 0.98, hi = Math.max(...vs) * 1.02;
  const xOf = (t: number) => (t - t0) / span;
  const yOf = (v: number) => 1 - (2 + ((v - lo) / (hi - lo || 1)) * (H - 4)) / H;
  const line = samples.map(([t, v], i) => `${i ? "L" : "M"}${(xOf(t) * W).toFixed(1)} ${(yOf(v) * H).toFixed(1)}`).join("");

  const move = (e: React.PointerEvent) => {
    const r = wrap.current!.getBoundingClientRect();
    const t = t0 + Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * span;
    let best = 0;
    for (let i = 1; i < samples.length; i++) if (Math.abs(samples[i][0] - t) < Math.abs(samples[best][0] - t)) best = i;
    setHover(best);
  };

  const h = hover !== null ? samples[hover] : null;
  const change = h ? h[1] - samples[0][1] : 0;
  const left = h ? xOf(h[0]) : 0;
  return (
    <div>
      <div className="spark-title">{title}</div>
      <div
        ref={wrap}
        className="spark-wrap"
        onPointerMove={move}
        onPointerDown={move}
        onPointerLeave={() => setHover(null)}
      >
        <svg className="spark" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label={`${title} over the run`}>
          <defs>
            <linearGradient id="spark-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="var(--data)" stopOpacity="0.45" />
              <stop offset="1" stopColor="var(--data)" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path d={`${line}L${W} ${H}L0 ${H}Z`} fill="url(#spark-fill)" />
          <path d={line} fill="none" stroke="var(--data-line)" strokeWidth="2" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
        </svg>
        {h && (
          <>
            <div className="spark-line" style={{ left: `${left * 100}%` }} />
            <div className="spark-dot" style={{ left: `${left * 100}%`, top: `${yOf(h[1]) * 100}%` }} />
            <div className="tooltip" style={left > 0.6 ? { right: `${(1 - left) * 100}%`, marginRight: 12, top: 0 } : { left: `${left * 100}%`, marginLeft: 12, top: 0 }}>
              <div className="tooltip-title"><span className="num">{((h[0] - t0) / 1000).toFixed(1)} s</span></div>
              <div className="tooltip-row"><span>{title}</span><span className="num">{format(h[1])}</span></div>
              <div className="tooltip-row"><span>Since start</span><span className="num">{signed(format(change))}</span></div>
            </div>
          </>
        )}
      </div>
      <div className="spark-axis num">
        <span>0 s</span>
        <span>{(span / 1000).toFixed(1)} s</span>
      </div>
    </div>
  );
}

/** Things about the device that change how to read the result. */
interface Flag {
  label: string;
  /** The full explanation, behind the tag's "i". */
  text: string;
}

/** Conditions that change how to read the whole report, shown as tags in the header. */
function runFlags(run: Run): Flag[] {
  const d = run.device;
  const flags: Flag[] = [];
  const loadName = LOADS.find((l) => l.ms === run.load)?.label;
  if (run.load) flags.push({ label: `${loadName ?? "Added"} load`, text: `The probe added ${run.load} ms of main-thread work to every frame, the way a slower processor would. Frame rates here run lower than this device would manage on its own.` });
  if (run.hz === 30) flags.push({ label: "Held to 30 fps", text: "The browser held frames to 30 fps. On an iPhone that usually means Low Power Mode is on. Turn it off and run again for a full result." });
  if (d.reducedMotion) flags.push({ label: "Reduced motion", text: "Reduced motion was on, so the site may have skipped animation. Most visitors see more motion than this run did." });
  if (d.connection && /2g|3g/.test(d.connection)) flags.push({ label: `${d.connection.toUpperCase()} network`, text: `On a ${d.connection.toUpperCase()} connection, so load times run long.` });
  if ((d.memory && d.memory <= 4) || (d.cores && d.cores <= 4)) flags.push({ label: "Lower-end device", text: "A lower-end device, which makes this a good stress test." });
  return flags;
}

function DevicePanel({ run }: { run: Run }) {
  const d = run.device;
  const loadName = LOADS.find((l) => l.ms === run.load)?.label;
  const groups: [string, [string, string | undefined][]][] = [
    ["Run", [
      ["Page", pathOf(run.url)],
      ["Pass", MODE_LABEL[run.mode]],
      ["Time", when(run.at)],
      ["Added load", run.load ? loadName ?? `${run.load} ms` : "None"],
    ]],
    ["System", [
      ["Operating system", [d.os, d.osVersion].filter(Boolean).join(" ")],
      ["Browser", [d.browser, d.browserVersion].filter(Boolean).join(" ")],
      ["Model", d.model],
    ]],
    ["Hardware", [
      ["Graphics", d.gpu],
      ["Processor cores", d.cores?.toString()],
      ["Memory", d.memory ? `${d.memory} GB or more` : undefined],
    ]],
    ["Display", [
      ["Screen", `${d.screen[0]} × ${d.screen[1]} at ${d.dpr}x`],
      ["Viewport", `${d.viewport[0]} × ${d.viewport[1]}`],
      ["Refresh rate", `${run.hz} Hz`],
    ]],
    ["Settings", [
      ["Input", d.touch ? "Touch" : "Pointer"],
      ["Network", d.connection?.toUpperCase()],
      ["Reduced motion", d.reducedMotion ? "On" : "Off"],
    ]],
  ];
  return (
    <>
      <div className="popover-head popover-head-row">
        <h2 className="h2">Details</h2>
        <button className="btn btn-secondary btn-icon-l" onClick={() => download(run)}>
          <Icon name="download" size={14} />Download JSON
        </button>
      </div>
      <div className="device-groups">
        {groups.map(([title, items]) => {
          const shown = items.filter(([, v]) => v);
          if (!shown.length) return null;
          return (
            <dl key={title} className="device-group">
              <div className="device-group-title">{title}</div>
              {shown.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
            </dl>
          );
        })}
      </div>
    </>
  );
}

/** Every rating a section can get, with the rule behind it. */
function RatingInfo({ hz }: { hz: number }) {
  return (
    <Info title="Rating">
      <p>How the section felt while scrolling, from its frames.</p>
      <div className="rating-defs">
        <div className="rating-def"><RatingTag rating="smooth" /><span>Holds 92% of {hz} fps, with 95% of frames on time and none over {FREEZE} ms.</span></div>
        <div className="rating-def"><RatingTag rating="uneven" /><span>Mostly fine, with dropped frames or a freeze you can notice.</span></div>
        <div className="rating-def"><RatingTag rating="choppy" /><span>Under {choppyBelow(hz)} fps, where motion stops looking continuous.</span></div>
      </div>
      <p>Too brief means it was on screen under {MIN_SECTION_TIME / 1000} s, too short to judge.</p>
    </Info>
  );
}

/** Where this run's value lands against the thresholds, in words. */
function runVerdict(m: Metric): string {
  const v = m.value!, good = m.good!, poor = m.poor!;
  if (m.key === "cls" && v === 0) return "This run: 0, so nothing moved once it appeared.";
  const here = `This run: ${m.display}`;
  if (m.level === "good") return v <= good / 2 ? `${here}, well inside good.` : `${here}, inside good.`;
  if (m.level === "warn") return `${here}, past good but not yet poor.`;
  return v > poor * 1.5 ? `${here}, far past the poor line.` : `${here}, past the poor line.`;
}

/** Text with `code` spans set as code. */
function withCode(text: string): ReactNode {
  return text.split(/(`[^`]+`)/).map((part, i) => (part.startsWith("`") ? <code key={i}>{part.slice(1, -1)}</code> : part));
}
