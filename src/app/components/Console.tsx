import { useEffect, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { CopyButton, Icon, Qr, ScoreRing, splitName, useNarrow } from "./ui";
import { Install } from "./Install";
import { OPEN_SETUP } from "./Footer";
import { importFile, listRuns, navigate, pathOf, removeRun, saveRun, when, type Saved } from "../lib";
import { decodeRun } from "../../shared/run";
import { tier } from "../../shared/stats";
import { DUR, EASE, reducedMotion } from "../../shared/motion";

// Run a test, in two states. First visit (no runs yet): a guide of three
// steps shown one at a time (install the probe, open your page on a phone,
// record a scroll), each checked once done. Returning: your runs lead, with a
// New run bar above them (the page field, QR, Copy link, Open) and setup
// folded behind a link.

const TARGET = "cadence.target";

function withPerf(base: string): string {
  const raw = base.trim();
  if (!raw) return "";
  try {
    const u = new URL(/^https?:\/\//.test(raw) ? raw : `https://${raw}`);
    // A site with a token is opened with ?perf=<token>; keep one already typed.
    if (u.searchParams.has("perf")) return `${u.origin}${u.pathname}${u.search}`;
    return `${u.origin}${u.pathname}${u.search ? `${u.search}&perf` : "?perf"}`;
  } catch {
    return raw;
  }
}

/** The address the probe will open, with the part Cadence adds marked. */
function LinkPreview({ link }: { link: string }) {
  const shown = link ? link.replace(/^https?:\/\//, "") : "example.com/?perf";
  const cut = /[?&]perf$/.test(shown) ? shown.length - 5 : shown.length;
  return (
    <p className="test-link" data-empty={!link || undefined}>
      <span className="test-link-url">{shown.slice(0, cut)}</span>
      {cut < shown.length && <span className="art test-link-perf" data-empty={!link || undefined}>{shown.slice(cut)}</span>}
    </p>
  );
}

export function Console() {
  const [base, setBase] = useState(() => {
    try { return localStorage.getItem(TARGET) ?? ""; } catch { return ""; }
  });
  const [runs, setRuns] = useState<Saved[]>(listRuns);
  const [selected, setSelected] = useState<string[]>([]);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);
  const link = withPerf(base);

  useEffect(() => {
    try { localStorage.setItem(TARGET, base); } catch {}
  }, [base]);

  const open = async (file: File) => {
    try {
      const { run, data } = await importFile(file);
      saveRun(run, data);
      navigate(`/r#${data}`);
    } catch (e) {
      setError(e instanceof Error && e.message.includes("Cadence") ? e.message : "That file couldn't be read.");
    }
  };

  // Drop a saved run anywhere on the page to open it.
  useEffect(() => {
    let depth = 0;
    const enter = (e: DragEvent) => {
      if (!e.dataTransfer?.types.includes("Files")) return;
      depth++;
      setDragging(true);
    };
    const leave = () => { if (--depth <= 0) { depth = 0; setDragging(false); } };
    const over = (e: DragEvent) => e.preventDefault();
    const drop = (e: DragEvent) => {
      e.preventDefault();
      depth = 0;
      setDragging(false);
      const file = e.dataTransfer?.files[0];
      if (file) open(file);
    };
    addEventListener("dragenter", enter);
    addEventListener("dragleave", leave);
    addEventListener("dragover", over);
    addEventListener("drop", drop);
    return () => {
      removeEventListener("dragenter", enter);
      removeEventListener("dragleave", leave);
      removeEventListener("dragover", over);
      removeEventListener("drop", drop);
    };
  }, []);

  const toggle = (id: string) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  const remove = (id: string, row: HTMLElement) => {
    const done = () => {
      setRuns(removeRun(id));
      setSelected((s) => s.filter((x) => x !== id));
    };
    if (reducedMotion()) return done();
    // The row folds away in place rather than vanishing.
    row.animate(
      [
        { height: `${row.offsetHeight}px`, opacity: 1 },
        { height: "0px", opacity: 0, paddingTop: "0px", paddingBottom: "0px", minHeight: "0px" },
      ],
      { duration: DUR.base, easing: EASE.inOut, fill: "forwards" },
    ).onfinish = done;
  };

  const first = runs.length === 0;

  return (
    <div className="console" data-signal data-mode={first ? "guide" : "runs"}>
      {first ? (
        <Guide base={base} setBase={setBase} link={link} onImport={() => fileInput.current?.click()} error={error} />
      ) : (
        <>
          {/* Returning: a new run is one field away; setup folds behind a link. */}
          <div className="newrun">
            <div className="newrun-head">
              <span className="field-label">New run</span>
              <SetupLink />
            </div>
            <PageField base={base} setBase={setBase} link={link} />
          </div>
          <div className="console-runs" id="runs">
            <div className="console-runs-head">
              <h3 className="console-runs-title">Your runs</h3>
              {runs.length >= 2 && selected.length < 2 && <span className="runs-hint">Select two or more to compare</span>}
              {selected.length >= 2 && (
                <button
                  className="btn btn-primary btn-icon-l"
                  style={{ animation: `rise ${DUR.slow}ms ${EASE.out} both` }}
                  onClick={() => navigate(`/compare#${selected.join(",")}`)}
                >
                  <Icon name="compare" size={14} />Compare {selected.length}
                </button>
              )}
              <button className="btn btn-secondary btn-icon-l" onClick={() => fileInput.current?.click()}>
                <Icon name="upload" size={14} />Import
              </button>
            </div>
            {error && <p className="note console-error">{error}</p>}
            <div className="crun-list">
              {runs.map((r) => {
                const n = splitName(r.name);
                return (
                  <div
                    key={r.id}
                    className="crun"
                    role="link"
                    tabIndex={0}
                    onClick={() => navigate(`/r#${r.data}`)}
                    onKeyDown={(e) => e.key === "Enter" && navigate(`/r#${r.data}`)}
                  >
                    <input
                      type="checkbox"
                      className="check"
                      checked={selected.includes(r.id)}
                      onClick={(e) => e.stopPropagation()}
                      onChange={() => toggle(r.id)}
                      aria-label={`Select ${r.name} to compare`}
                    />
                    <div className="crun-name">
                      <span className="crun-device" style={{ viewTransitionName: `name-${r.id}` }}>{n.device}</span>
                      <span className="crun-sub" title={pathOf(r.url)}><span>{n.browser}</span><span>{when(r.at)}</span></span>
                    </div>
                    <RunStrip data={r.data} />
                    <span className="crun-fps num">{Math.round(r.fps)}<span className="frames-unit">fps</span></span>
                    <span className="crun-score">{r.score !== undefined && <ScoreRing score={r.score} size={28} />}</span>
                    <button
                      className="icon-btn"
                      data-tip="Remove"
                      aria-label={`Remove ${r.name}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        remove(r.id, (e.currentTarget as HTMLElement).closest(".crun") as HTMLElement);
                      }}
                    >
                      <Icon name="trash" />
                    </button>
                  </div>
                );
              })}
            </div>
            <p className="console-foot">Saved in this browser. Report links open on any device.</p>
          </div>
        </>
      )}
      <input ref={fileInput} type="file" accept="application/json,.json" hidden onChange={(e) => e.target.files?.[0] && open(e.target.files[0])} />
      {dragging && <div className="drop-veil">Drop a run to open it</div>}
    </div>
  );
}

/** The page to test, with its actions: the QR code for a phone (where there's
 *  a mouse), Copy link and Open. */
function PageField({ base, setBase, link, onAct }: { base: string; setBase: (v: string) => void; link: string; onAct?: () => void }) {
  return (
    <div className="console-page">
      <div className="link-row" data-signal-y>
        <input
          id="target"
          className="field"
          value={base}
          onChange={(e) => setBase(e.target.value)}
          spellCheck={false}
          autoCapitalize="off"
          placeholder="https://example.com"
          aria-label="Page to test"
        />
        <QrButton link={link} onOpen={onAct} />
        <CopyButton text={() => link} label="Copy link" className="btn btn-lg btn-secondary" disabled={!link} onCopy={onAct} />
        <a className="btn btn-lg btn-primary" href={link || undefined} aria-disabled={!link || undefined} target="_blank" rel="noopener" onClick={onAct}>Open</a>
      </div>
      <LinkPreview link={link} />
    </div>
  );
}

// The first visit: three steps, one at a time. Each step is checked once
// done (remembered in this browser), and the guide opens on the first step
// not yet done. The third step's output is the runs list itself: once the
// first report is opened in this browser, the guide gives way to Your runs.
const GUIDE = "cadence.guide";
const GUIDE_CHANGE = "cadence:guide"; // progress changed (the inline guide and the sheet share it)
type Done = { installed?: boolean; opened?: boolean };
const readDone = (): Done => {
  try { return JSON.parse(localStorage.getItem(GUIDE) ?? "{}") as Done; } catch { return {}; }
};
const firstOpen = (d: Done) => (d.installed ? (d.opened ? 2 : 1) : 0);

/** The flash that marks where Get started landed: a ring that fades. */
function flash(el: Element | null) {
  if (!el || reducedMotion()) return;
  (el as HTMLElement).animate(
    [{ outlineColor: "var(--ink-3)" }, { outlineColor: "transparent" }],
    { duration: 1400, delay: 500, easing: EASE.out, fill: "both" },
  );
}
const STEPS = ["Install the probe", "Open your page on a phone", "Record a scroll"] as const;

function Guide({ base, setBase, link, onImport, error, sheet }: { base: string; setBase: (v: string) => void; link: string; onImport?: () => void; error: string; sheet?: boolean }) {
  const [done, setDone] = useState<Done>(readDone);
  const [step, setStep] = useState(() => firstOpen(readDone()));
  const mark = (k: keyof Done) => {
    const next = { ...readDone(), [k]: true };
    try { localStorage.setItem(GUIDE, JSON.stringify(next)); } catch {}
    setDone(next);
    dispatchEvent(new Event(GUIDE_CHANGE));
  };
  const checked = [!!done.installed, !!done.opened, false];
  useEffect(() => {
    const sync = () => setDone(readDone());
    addEventListener(GUIDE_CHANGE, sync);
    return () => removeEventListener(GUIDE_CHANGE, sync);
  }, []);

  // Get started and the footer's Set up link bring the guide into view on
  // the first step not yet done, and mark where it landed.
  const el = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (sheet) return;
    const show = () => {
      setStep(firstOpen(readDone()));
      requestAnimationFrame(() => {
        const box = el.current?.closest(".console");
        box?.scrollIntoView({ behavior: reducedMotion() ? "auto" : "smooth", block: "start" });
        flash(box ?? null);
      });
    };
    if (location.hash === "#setup") show();
    addEventListener(OPEN_SETUP, show);
    return () => removeEventListener(OPEN_SETUP, show);
  }, [sheet]);

  return (
    <div className="guide" id={sheet ? undefined : "setup"} ref={el}>
      <ol className="guide-steps" role="tablist" aria-label="Setup steps" data-signal-y>
        {STEPS.map((t, i) => (
          <li key={t}>
            <button role="tab" aria-selected={step === i} data-done={checked[i] || undefined} onClick={() => setStep(i)}>
              <span className="guide-num num" aria-hidden="true">{checked[i] ? <Icon name="check" size={14} /> : i + 1}</span>
              <span className="guide-title">{t}</span>
            </button>
          </li>
        ))}
      </ol>
      <div className="guide-body" key={step} role="tabpanel">
        {step === 0 && (
          <>
            <p className="guide-lede">Add it once, in your root layout.</p>
            <Install onCopy={() => mark("installed")} />
          </>
        )}
        {step === 1 && (
          <>
            <p className="guide-lede">Cadence loads only with <code className="guide-code">?perf</code> in the address. Open your page with it on the phone you want to test.</p>
            <PageField base={base} setBase={setBase} link={link} onAct={() => mark("opened")} />
          </>
        )}
        {step === 2 && (
          <>
            <p className="guide-lede">Scroll through the page, then tap Stop on the Cadence bar. Open the report's link here to keep it in Your runs.</p>
            <div className="crun-empty">
              <span className="crun-empty-strip" aria-hidden="true">
                {Array.from({ length: 24 }, (_, i) => <span key={i} />)}
              </span>
              <span>Your first run lands here</span>
            </div>
            {onImport && <button className="guide-import" onClick={onImport}>Have a run file? Import it</button>}
            {error && <p className="note console-error">{error}</p>}
          </>
        )}
      </div>
      <div className="guide-foot">
        {step > 0 && <button className="btn btn-secondary" onClick={() => setStep(step - 1)}>Back</button>}
        {step < 2 && <button className="btn btn-primary" onClick={() => setStep(step + 1)}>Next</button>}
      </div>
    </div>
  );
}

/** Returning: the setup steps, folded behind a quiet link beside New run. */
function SetupLink() {
  const [open, setOpen] = useState(() => location.hash === "#setup");
  const el = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const show = () => {
      setOpen(true);
      requestAnimationFrame(() => {
        const box = el.current?.closest(".console");
        box?.scrollIntoView({ behavior: reducedMotion() ? "auto" : "smooth", block: "start" });
        flash(box ?? null);
      });
    };
    addEventListener(OPEN_SETUP, show);
    return () => removeEventListener(OPEN_SETUP, show);
  }, []);
  return (
    <>
      <button className="setup-more" aria-expanded={open} onClick={() => setOpen(!open)}>
        Setup steps<Icon name="chevron" size={14} />
      </button>
      <div className="disclosure-body newrun-setup" id="setup" ref={el} data-open={open || undefined}>
        <div><div className="setup-body"><Install /></div></div>
      </div>
    </>
  );
}

/** A run's frames as a strip: the run split into equal stretches of time, each
 *  shown as its worst frame (on time green, late amber, frozen red). Phones
 *  split it into fewer stretches, so the bars stay wide. */
function RunStrip({ data }: { data: string }) {
  const BUCKETS = useNarrow() ? 20 : 32;
  const [tiers, setTiers] = useState<number[] | null>(null);
  useEffect(() => {
    let live = true;
    decodeRun(data).then((run) => {
      const interval = 1000 / run.hz;
      const d = run.frames.map((f) => f / 10);
      const total = d.reduce((a, b) => a + b, 0) || 1;
      const out = new Array(BUCKETS).fill(0);
      let t = 0;
      // A frame marks every stretch it spans, so a long freeze shows at its full length.
      for (const x of d) {
        const first = Math.min(BUCKETS - 1, Math.floor((t / total) * BUCKETS));
        const last = Math.min(BUCKETS - 1, Math.max(first, Math.ceil(((t + x) / total) * BUCKETS) - 1));
        const level = tier(x, interval);
        for (let b = first; b <= last; b++) out[b] = Math.max(out[b], level);
        t += x;
      }
      if (live) setTiers(out);
    }).catch(() => {});
    return () => { live = false; };
  }, [data, BUCKETS]);
  return (
    <span className="crun-strip" aria-hidden="true" style={{ "--n": BUCKETS } as CSSProperties}>
      {(tiers ?? new Array(BUCKETS).fill(-1)).map((v, i) => (
        <span key={i} data-tier={v === 2 ? "freeze" : v === 1 ? "late" : v < 0 ? "none" : undefined} />
      ))}
    </span>
  );
}

/** The QR code for a phone, in a popover from its button (on a phone you're
 *  already there, so it only shows where there's a mouse). */
function QrButton({ link, onOpen }: { link: string; onOpen?: () => void }) {
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => { if (!wrap.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    addEventListener("pointerdown", close);
    addEventListener("keydown", esc);
    return () => { removeEventListener("pointerdown", close); removeEventListener("keydown", esc); };
  }, [open]);
  return (
    <span className="qr-wrap" ref={wrap}>
      <button
        className="btn btn-lg btn-secondary qr-btn icon-only"
        aria-expanded={open}
        aria-label="Open on a phone"
        data-tip={open ? undefined : "Open on a phone"}
        disabled={!link}
        onClick={() => { if (!open) onOpen?.(); setOpen(!open); }}
      >
        <Icon name="phone" size={16} />
      </button>
      {open && link && (
        <div className="qr-pop" role="dialog" aria-label="Scan to open on a phone">
          <div className="qr-frame">
            {["tl", "tr", "bl", "br"].map((c) => <span key={c} className="vs-handle" data-at={c} />)}
            <Qr text={link} />
          </div>
          <p className="meta">Scan to open it on a phone</p>
        </div>
      )}
    </span>
  );
}

// On phones, Get started opens the guide as a bottom sheet rather than
// scrolling the page to it. It rises from the bottom over a veil; tapping the
// veil, the close button, Escape or dragging it down puts it away. Progress
// is shared with the guide in the page.
export const OPEN_SHEET = "cadence:setup-sheet";

export function SetupSheet() {
  const [shown, setShown] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [base, setBase] = useState(() => {
    try { return localStorage.getItem(TARGET) ?? ""; } catch { return ""; }
  });
  const sheet = useRef<HTMLDivElement>(null);
  const drag = useRef<{ y: number; t: number } | null>(null);

  useEffect(() => {
    const show = () => {
      try { setBase(localStorage.getItem(TARGET) ?? ""); } catch {}
      setLeaving(false);
      setShown(true);
    };
    addEventListener(OPEN_SHEET, show);
    return () => removeEventListener(OPEN_SHEET, show);
  }, []);
  useEffect(() => {
    if (!shown) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && close();
    addEventListener("keydown", esc);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { removeEventListener("keydown", esc); document.body.style.overflow = prev; };
  }, [shown]);
  useEffect(() => {
    try { localStorage.setItem(TARGET, base); } catch {}
  }, [base]);

  const close = () => {
    if (reducedMotion()) { setShown(false); return; }
    setLeaving(true);
    window.setTimeout(() => { setShown(false); setLeaving(false); }, DUR.base);
  };

  // Drag down from the grip to dismiss: past a third of the way, or flicked.
  const down = (e: React.PointerEvent) => {
    drag.current = { y: e.clientY, t: performance.now() };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };
  const move = (e: React.PointerEvent) => {
    if (!drag.current || !sheet.current) return;
    const dy = Math.max(0, e.clientY - drag.current.y);
    sheet.current.style.transition = "none";
    sheet.current.style.transform = `translateY(${dy}px)`;
  };
  const up = (e: React.PointerEvent) => {
    if (!drag.current || !sheet.current) return;
    const dy = Math.max(0, e.clientY - drag.current.y);
    const v = dy / Math.max(1, performance.now() - drag.current.t);
    drag.current = null;
    sheet.current.style.transition = "";
    sheet.current.style.transform = "";
    if (dy > sheet.current.offsetHeight / 3 || v > 0.6) close();
  };

  if (!shown) return null;
  return createPortal(
    <div className="sheet-layer" data-leaving={leaving || undefined}>
      <div className="sheet-veil" onClick={close} />
      <div className="sheet" ref={sheet} role="dialog" aria-modal="true" aria-label="Set up Cadence">
        <div className="sheet-grip" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
          <span aria-hidden="true" />
        </div>
        <button className="icon-btn sheet-close" aria-label="Close" onClick={close}><Icon name="close" /></button>
        <div className="sheet-body">
          <Guide sheet base={base} setBase={setBase} link={withPerf(base)} error="" />
        </div>
      </div>
    </div>,
    document.body,
  );
}

/** The same guide on the Docs page, standing on its own, its progress shared
 *  with the home page's. */
export function SetupGuide() {
  const [base, setBase] = useState(() => {
    try { return localStorage.getItem(TARGET) ?? ""; } catch { return ""; }
  });
  useEffect(() => {
    try { localStorage.setItem(TARGET, base); } catch {}
  }, [base]);
  return (
    <div className="console doc-guide" data-mode="guide">
      <Guide sheet base={base} setBase={setBase} link={withPerf(base)} error="" />
    </div>
  );
}
