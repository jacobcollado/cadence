import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Icon } from "../components/ui";
import { HowPipeline } from "../components/HowPipeline";
import { ExampleRun, type Group } from "../components/ExampleRun";
import { FrameTimeline } from "../components/FrameTimeline";
import { TopBar } from "../components/TopBar";
import { HeroAccordion } from "../components/HeroAccordion";
import { SignalLine } from "../components/SignalLine";
import { VsLens } from "../components/VsLens";
import { navigate } from "../lib";
import { Console, OPEN_SHEET, SetupSheet } from "../components/Console";
import { OPEN_SETUP } from "../components/Footer";
import { introStill, introPlayed, markIntroPlayed } from "../../shared/motion";
import { INERTIA_RUN } from "../examples";


// The example cards' runs, as frames per section (each the refreshes it
// took). Inertia's are its real sections, all on time (60 fps); the demo
// makes one mistake per section, named by its cause.
const INERTIA_GROUPS: Group[] = [
  { name: "Hero", frames: Array(4).fill(1) },
  { name: "About", frames: Array(5).fill(1) },
  { name: "Work", frames: Array(4).fill(1) },
  { name: "What we do", frames: Array(9).fill(1) },
  { name: "Why us", frames: Array(9).fill(1) },
  { name: "Close", frames: Array(5).fill(1) },
];
const DEMO_GROUPS: Group[] = [
  { name: "Canvas", frames: [1, 1, 2, 1, 2] },
  { name: "Layout", frames: [1, 3, 1, 2] },
  { name: "Tracker", frames: [1, 1, 5, 1] },
  { name: "Script", frames: [2, 1, 2, 2] },
  { name: "Form", frames: [1, 2, 1, 3] },
];


// Each fact as the literal thing that proves it.
const FREE: { token: string; title: string }[] = [
  { token: "npm i cadence-probe", title: "No account or API key" },
  { token: "localStorage", title: "Runs stay in your browser" },
  { token: "?perf", title: "Never loads for visitors" },
  { token: "MIT", title: "Open source" },
];

export function Home() {
  useHeroTop();
  useIntroOnce();
  return (
    <div className="shell">
      <TopBar />

      <div className="rails">
      {/* The hero's backdrop: "phosphor" (each frame's afterglow, drawn by HeroStall), "grid", "glow" or "bay". */}
      <section className="start hero enter" data-backdrop="phosphor" data-visual="stall">
        <div className="hero-copy">
          <h1 className="title">Find where your site drops frames</h1>
          <div className="hero-side">
            {/* Phones get the short line; wider screens have room for the whole thought. */}
            <p className="lede">
              <span className="lede-short">Frame timing from a real phone.</span>
              <span className="lede-full">Record a scroll on a real phone. Cadence times every frame and names the slow section and its cause.</span>
            </p>
            <div className="start-actions">
              <a href="#setup" className="btn btn-lg btn-primary" onClick={(e) => { e.preventDefault(); startSetup(); }}>Get started</a>
              <a href={`/r?example#${INERTIA_RUN}`} className="btn btn-lg btn-secondary" onClick={(e) => { e.preventDefault(); navigate(`/r?example#${INERTIA_RUN}`); }}>See a report</a>
            </div>
          </div>
        </div>
        <HeroAccordion />
      </section>

      <Reveal title="Same page, different frame rates">
        <FrameTimeline />
      </Reveal>

      <Reveal title="How it works">
        <HowPipeline />
      </Reveal>

      <Reveal title="Example reports">
        <div className="example-cards">
          <a className="card example" data-signal href={`/r?example#${INERTIA_RUN}`} onClick={(e) => { e.preventDefault(); navigate(`/r?example#${INERTIA_RUN}`); }}>
            <ExampleRun rating="smooth" groups={INERTIA_GROUPS} />
            <span className="example-copy">
              <span className="example-title">Inertia, our studio's site</span>
              <span className="meta">Every frame on time. Its 5.4{"\u00a0"}s load is the slow part.</span>
            </span>
            <span className="example-go">Open report<Icon name="forward" size={14} /></span>
          </a>
          <a className="card example" href="/demo.html" target="_blank" rel="noopener">
            <ExampleRun rating="choppy" groups={DEMO_GROUPS} />
            <span className="example-copy">
              <span className="example-title">Demo page with known regressions</span>
              <span className="meta">One mistake per section, each named in its report.</span>
            </span>
            <span className="example-go">Open demo<Icon name="external" size={14} /></span>
          </a>
        </div>
      </Reveal>

      <Reveal title="Lighthouse and DevTools miss this">
        <VsLens />
      </Reveal>

      <Reveal title="Free and open source">
        <ul className="free-grid">
          {FREE.map((f) => (
            <li key={f.title} className="free">
              <code className="free-token">{f.token}</code>
              <span className="free-title">{f.title}</span>
            </li>
          ))}
        </ul>
      </Reveal>

      <Reveal title="Run a test">
        <Console />
      </Reveal>
      <SignalLine />
      </div>
      <SetupSheet />

    </div>
  );
}

/** The intro plays once per session. When it already has, the page opens
    finished: [data-still] stops the frames' recording animations for the
    visit, and [data-settling] holds every transition for the first frames so
    nothing slides into its finished state (hovers and tabs keep theirs). */
function useIntroOnce() {
  useLayoutEffect(() => {
    const root = document.documentElement;
    let raf = 0;
    if (introPlayed()) {
      root.dataset.still = "";
      root.dataset.settling = "";
      raf = requestAnimationFrame(() => { raf = requestAnimationFrame(() => { delete root.dataset.settling; }); });
    }
    const stop = markIntroPlayed();
    return () => { stop(); cancelAnimationFrame(raf); delete root.dataset.still; delete root.dataset.settling; };
  }, []);
}

/** Get started: on phones the guide opens as a bottom sheet; elsewhere the
    page scrolls to it, on the first step not done, and marks where it landed. */
function startSetup() {
  dispatchEvent(new Event(matchMedia("(max-width: 759px)").matches ? OPEN_SHEET : OPEN_SETUP));
}

/** Where the hero starts, as --hero-top, so on small screens it can fill
    exactly the rest of the first screen. The banner above it wraps
    differently at every width and can be closed, so it's measured. */
function useHeroTop() {
  useLayoutEffect(() => {
    const root = document.documentElement;
    const set = () => {
      const hero = document.querySelector<HTMLElement>(".rails .hero");
      if (hero) root.style.setProperty("--hero-top", `${Math.round(hero.getBoundingClientRect().top + scrollY)}px`);
    };
    set();
    const ro = new ResizeObserver(set);
    ro.observe(document.body);
    return () => { ro.disconnect(); root.style.removeProperty("--hero-top"); };
  }, []);
}

/** A home section: its heading above the content (beside it when split), rising
    into place the first time it scrolls into view. */
function Reveal({ title, lede, split, children }: { title: string; lede?: string; split?: boolean; children: ReactNode }) {
  const el = useRef<HTMLElement>(null);
  const [shown, setShown] = useState(introStill);
  useEffect(() => {
    if (shown) return;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      setShown(true);
      io.disconnect();
    }, { rootMargin: "0px 0px -10% 0px" });
    io.observe(el.current!);
    return () => io.disconnect();
  }, []);
  return (
    <section ref={el} className="home-sec" data-split={split || undefined} data-shown={shown || undefined}>
      <div className="home-head">
        <h2 className="subtitle">{title}</h2>
        {lede && <p className="lede">{lede}</p>}
      </div>
      <div className="home-body">{children}</div>
    </section>
  );
}
