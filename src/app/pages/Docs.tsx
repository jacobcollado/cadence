import { useEffect, useState, type ReactNode } from "react";
import { Brand, TopBar } from "../components/TopBar";
import { GitHubStar } from "../components/GitHubStar";
import { Footer } from "../components/Footer";
import { SetupGuide } from "../components/Console";
import { CopyButton, Icon } from "../components/ui";
import { reducedMotion } from "../../shared/motion";

// The docs, laid out the way developer docs are: a sidebar of grouped links
// on the left, the current one marked; one content column of plain prose,
// tables, code blocks with a language label and copy, notes, and a few
// captioned figures. Get started is the home page's setup guide. On phones
// the sidebar becomes a list pinned under the title.

type Link = { id: string; title: string };
const GROUPS: { title: string; links: Link[] }[] = [
  { title: "Guide", links: [
    { id: "start", title: "Get started" },
    { id: "test", title: "Running a test" },
    { id: "report", title: "Reading a report" },
    { id: "compare", title: "Comparing devices" },
    { id: "tips", title: "Tips" },
  ] },
  { title: "Reference", links: [
    { id: "options", title: "Options" },
    { id: "address", title: "Address switches" },
    { id: "browsers", title: "Browser support" },
  ] },
  { title: "More", links: [
    { id: "privacy", title: "Privacy" },
  ] },
];
const LINKS = GROUPS.flatMap((g) => g.links);

function H2({ id, children }: { id: string; children: ReactNode }) {
  return (
    <div className="dx-h2-row" id={id}>
      <h2 className="dx-h2">{children}</h2>
      <CopyButton text={() => `${location.origin}${location.pathname}#${id}`} label="Copy link to section" className="doc-anchor" />
    </div>
  );
}

/** A code block: its language on a header row with Copy, the code beneath. */
function Code({ lang, children }: { lang: string; children: string }) {
  return (
    <div className="dx-code">
      <div className="dx-code-head">
        <span>{lang}</span>
        <CopyButton text={() => children} label="Copy" icon="copy" className="dx-code-copy" />
      </div>
      <pre><code>{children}</code></pre>
    </div>
  );
}

/** A note beside the prose: an icon and a short line. */
function Note({ children }: { children: ReactNode }) {
  return (
    <div className="dx-note">
      <span className="dx-note-icon"><Icon name="info" size={16} /></span>
      <div>{children}</div>
    </div>
  );
}

/** A figure with its caption. */
function Figure({ caption, children }: { caption: ReactNode; children: ReactNode }) {
  return (
    <figure className="dx-figure">
      <div className="dx-figure-body">{children}</div>
      <figcaption>{caption}</figcaption>
    </figure>
  );
}

/** Three devices, half a second each, as plain frame strips: a frame's
 *  width is how many refreshes it took. Static and flat. */
const DEVICES: { name: string; fps: number; frames: number[] }[] = [
  { name: "Laptop", fps: 60, frames: Array(30).fill(1) },
  { name: "iPhone", fps: 54, frames: [1, 2, 1, 1, 2, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1] },
  { name: "Android", fps: 40, frames: [1, 2, 2, 1, 1, 1, 2, 2, 5, 1, 1, 1, 1, 1, 2, 1, 1, 2, 1, 1] },
];
function DeviceStrips() {
  return (
    <div className="dx-strips" aria-label="Half a second of the same scroll: laptop 60 fps, iPhone 54 fps with some late frames, Android 40 fps with late frames and an 83 ms freeze.">
      {DEVICES.map((d) => (
        <div key={d.name} className="dx-strip-row">
          <span className="dx-strip-name">{d.name}</span>
          <span className="dx-strip" aria-hidden="true">
            {d.frames.map((n, i) => <span key={i} data-tier={n >= 3 ? "freeze" : n === 2 ? "late" : undefined} style={{ flexGrow: n }} />)}
          </span>
          <span className="dx-strip-fps num">{d.fps} fps</span>
        </div>
      ))}
    </div>
  );
}

export function Docs() {
  const [active, setActive] = useState(LINKS[0].id);
  const [tocOpen, setTocOpen] = useState(false);
  // The current section: the last whose top has passed the upper quarter.
  useEffect(() => {
    const els = LINKS.map((l) => document.getElementById(l.id)!);
    let raf = 0;
    const update = () => {
      raf = 0;
      const line = innerHeight * 0.25;
      let current = els[0];
      for (const el of els) if (el.getBoundingClientRect().top <= line) current = el;
      setActive(current.id);
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(update); };
    update();
    addEventListener("scroll", onScroll, { passive: true });
    return () => { removeEventListener("scroll", onScroll); cancelAnimationFrame(raf); };
  }, []);

  const go = (id: string) => (e: React.MouseEvent) => {
    e.preventDefault();
    setTocOpen(false);
    document.getElementById(id)?.scrollIntoView({ behavior: reducedMotion() ? "auto" : "smooth", block: "start" });
    history.replaceState(null, "", `#${id}`);
  };

  const nav = (phone = false) => GROUPS.map((g) => (
    <div key={g.title} className="dx-nav-group">
      <div className="dx-nav-title">{g.title}</div>
      {g.links.map((l) => (
        <a key={l.id} href={`#${l.id}`} onClick={go(l.id)} aria-current={active === l.id || undefined} tabIndex={phone && !tocOpen ? -1 : undefined}>{l.title}</a>
      ))}
    </div>
  ));

  return (
    <div className="shell docs">
      <TopBar docs />
      <div className="rails dx">
        <aside className="dx-side">
          {/* The logo and links stay at the top as you scroll; the Star stays
              at the bottom of the window. The sidebar itself runs the page's
              full height, down beside the footer. */}
          <div className="dx-side-top">
            <div className="dx-side-head"><Brand /></div>
            <nav className="dx-nav" aria-label="Documentation">{nav()}</nav>
          </div>
          <div className="dx-side-foot"><GitHubStar /></div>
        </aside>

        <article className="dx-main">
          <header className="dx-head">
            <h1 className="dx-h1">Cadence documentation</h1>
            <p className="dx-lede">Add Cadence to your site, run a test on any device, and read what it found.</p>
          </header>

          {/* Phones: the sidebar as a list under the title, pinned once scrolled to. */}
          <div className="doc-toc" data-open={tocOpen || undefined}>
            <button className="doc-toc-btn" aria-expanded={tocOpen} onClick={() => setTocOpen(!tocOpen)}>
              <span className="doc-toc-current">{LINKS.find((l) => l.id === active)?.title}</span>
              <Icon name="chevron" />
            </button>
            <div className="disclosure-body" data-open={tocOpen || undefined}>
              <div><nav className="dx-nav dx-nav-phone" aria-label="Documentation">{nav(true)}</nav></div>
            </div>
          </div>

          <section>
            <H2 id="start">Get started</H2>
            <p>Setup is two lines of code. After that, any page of your site can be tested on any device by adding <code>?perf</code> to its address.</p>
            <SetupGuide />
            <h3 className="dx-h3">Without React</h3>
            <p>Call <code>loadCadence()</code> once when your page starts. It takes the same <a href="#options" onClick={go("options")}>options</a> as <code>{"<Cadence />"}</code>.</p>
            <Code lang="js">{`import { loadCadence } from "cadence-probe";\n\nloadCadence();`}</Code>
          </section>

          <section>
            <H2 id="test">Running a test</H2>
            <p>With <code>?perf</code> in the address, a Cadence panel appears in the corner. It shows the frame rate now and the section in the middle of the screen. Pick a pass, press Start, and when it ends press Open report.</p>
            <table className="dx-table">
              <thead><tr><th>Pass</th><th>What it does</th></tr></thead>
              <tbody>
                <tr><td>Steady</td><td>Scrolls the whole page at one screen per second, like someone reading. Start here.</td></tr>
                <tr><td>Fast</td><td>Scrolls at four screens per second. The hardest test, and the one most sites fail first.</td></tr>
                <tr><td>Idle</td><td>Holds still for ten seconds. Catches animations and videos that keep the page busy when nobody scrolls.</td></tr>
                <tr><td>Manual</td><td>Records while you scroll and tap yourself, for up to two minutes. For menus, forms and anything a script can't reach.</td></tr>
              </tbody>
            </table>
            <h3 className="dx-h3">Added load</h3>
            <p>Added load gives the device extra work on every frame, so a fast laptop behaves more like a slower phone. Light adds a little, Heavy adds more.</p>
            <Note>A real, slower phone is still the better test.</Note>
          </section>

          <section>
            <H2 id="report">Reading a report</H2>
            <p>A report opens on three tiles. Each is a part of the result with its own verdict; select a tile to see its detail. Every number has an <strong>i</strong> beside it that explains what it means and what counts as good.</p>
            <table className="dx-table">
              <thead><tr><th>Tile</th><th>What it shows</th></tr></thead>
              <tbody>
                <tr><td>Smoothness</td><td>The frame rate, and whether the page and each of its sections scrolled Smooth, Uneven or Choppy.</td></tr>
                <tr><td>Page load</td><td>How fast the page appeared, on the thresholds Google uses for Core Web Vitals.</td></tr>
                <tr><td>Memory</td><td>Whether the page kept piling up elements or memory during the run.</td></tr>
              </tbody>
            </table>
            <h3 className="dx-h3">Scores</h3>
            <p>Each tile and the report have a score out of 100, as in Lighthouse: 90 and up is good, 50 to 89 needs work, under 50 is poor.</p>
            <p>Each measurement is scored on Lighthouse's curve, set so that Cadence's good threshold scores 90 and its poor threshold scores 50. <strong>Smoothness</strong> weighs the frame rate at half, then the share of frames on time and the longest frame. <strong>Page load</strong> weighs largest paint and layout shift most. <strong>Memory</strong> scores how much the heap and the page's elements grew. The overall score weighs smoothness at half, page load at 30 and memory at 20, counting only what was measured.</p>
            <h3 className="dx-h3">Terms</h3>
            <dl className="dx-dl">
              <dt>Dropped frame</dt>
              <dd>The screen was ready for a new frame but the page wasn't, so a refresh showed the old one again. The scroll visibly skips.</dd>
              <dt>Freeze</dt>
              <dd>One frame that took 50 ms or longer. The page stops for a moment you can see.</dd>
              <dt>Cause</dt>
              <dd>What the browser was busy with when frames froze: a script (named, with its file), layout, or drawing.</dd>
            </dl>
          </section>

          <section>
            <H2 id="compare">Comparing devices</H2>
            <p>Every report you open is saved to Your runs on the home page. Select two or more and press Compare to see them side by side, section by section, with a sentence that names the biggest gap.</p>
            <Figure caption="The same half second of scrolling on three devices. Each bar is a frame, as wide as it took; amber is late, red is a freeze.">
              <DeviceStrips />
            </Figure>
            <p>A good set to compare: a recent iPhone, a mid-range Android and a laptop.</p>
          </section>

          <section>
            <H2 id="tips">Tips</H2>
            <ul className="dx-list">
              <li><strong>Test on a real, slower phone.</strong> A mid-range Android tells you more than the newest iPhone; most visitors don't have the newest phone.</li>
              <li><strong>Run each pass twice.</strong> The first run can include images and fonts still loading. The second shows how the page scrolls once settled.</li>
              <li><strong>Turn off Low Power Mode.</strong> On iPhone it limits Safari to 30 frames per second. The report says when it spots this.</li>
              <li><strong>Use a Chromium browser for the cause.</strong> Only Chromium reports which script caused a freeze.</li>
              <li><strong>Close other apps and tabs.</strong> They compete for the processor and can make your site look slower than it is.</li>
              <li><strong>Name your sections.</strong> Cadence names sections from their headings. To choose a name, add <code>data-cadence="Pricing"</code> to the section's element.</li>
            </ul>
          </section>

          <section>
            <H2 id="options">Options</H2>
            <p>Both <code>{"<Cadence />"}</code> and <code>loadCadence()</code> take these options.</p>
            <table className="dx-table">
              <thead><tr><th>Option</th><th>Type</th><th>Default</th><th>Description</th></tr></thead>
              <tbody>
                <tr><td><code>param</code></td><td><code>string</code></td><td><code>"perf"</code></td><td>The word that turns Cadence on in the address.</td></tr>
                <tr><td><code>enabled</code></td><td><code>boolean</code></td><td><code>true</code></td><td>Set to <code>false</code> to never load Cadence, for example on a live site you only test on staging.</td></tr>
                <tr><td><code>token</code></td><td><code>string</code></td><td>None</td><td>Only <code>?perf=</code> followed by this token turns Cadence on; plain <code>?perf</code> does nothing.</td></tr>
                <tr><td><code>app</code></td><td><code>string</code></td><td>This site</td><td>Where reports open.</td></tr>
              </tbody>
            </table>
            <Note>A token makes Cadence safe to ship to production: it keeps casual visitors out, and Cadence only measures their own scroll and sends nothing anywhere.</Note>
            <Code lang="tsx">{`// On production, turned on only with ?perf=x7k2-team\n<Cadence token="x7k2-team" />\n\n// Only on staging, turned on with ?test\n<Cadence param="test" enabled={process.env.NODE_ENV !== "production"} />`}</Code>
          </section>

          <section>
            <H2 id="address">Address switches</H2>
            <table className="dx-table">
              <thead><tr><th>Add to the address</th><th>Effect</th></tr></thead>
              <tbody>
                <tr><td><code>?perf</code></td><td>Loads Cadence on the page.</td></tr>
                <tr><td><code>?perf=&lt;token&gt;</code></td><td>Loads it when a token is set.</td></tr>
                <tr><td><code>?perf=off</code></td><td>Turns it off in this tab.</td></tr>
              </tbody>
            </table>
          </section>

          <section>
            <H2 id="browsers">Browser support</H2>
            <p>Cadence runs in any modern browser. Chromium browsers (Chrome, Edge, Arc, Dia, Aside, Helium) report the most.</p>
            <table className="dx-table dx-table-matrix">
              <thead><tr><th>Measurement</th><th>Chromium</th><th>Safari</th><th>Firefox</th></tr></thead>
              <tbody>
                {[["Frames and freezes", true], ["Sections", true], ["Page elements", true], ["Script behind a freeze", false], ["Layout shift", false], ["Input delay", false], ["Memory heap", false]].map(([name, all]) => (
                  <tr key={name as string}>
                    <td>{name}</td>
                    <td><Icon name="check" size={16} /></td>
                    <td>{all ? <Icon name="check" size={16} /> : <span className="dx-no">No</span>}</td>
                    <td>{all ? <Icon name="check" size={16} /> : <span className="dx-no">No</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p>What a browser doesn't report shows as not reported in the report, never as zero.</p>
          </section>

          <section>
            <H2 id="privacy">Privacy</H2>
            <p>Cadence has no server and never sees a run. A run travels inside its own report link: everything after the <code>#</code> stays in the browser, and browsers never send it to any server.</p>
            <Figure caption="A report link. The address is sent to the server; the run after the # never leaves the browser.">
              <div className="dx-link" aria-hidden="true">
                <span className="dx-link-part"><code>cadence.dev/r</code><span>Sent to the server</span></span>
                <span className="dx-link-part dx-link-private"><code>#7Zhfbxu5FUe_isDniw3Je_ln5m2Rx…</code><span>Never leaves the browser</span></span>
              </div>
            </Figure>
            <p>A report link contains the page address, the device and browser, section names and slow script names. Share it the way you'd share a screenshot of your site.</p>
            <h3 className="dx-h3">Where runs are saved</h3>
            <p>Opening a report saves the run to that browser's run list, on that device only. Clearing site data or a private window removes it, and Safari clears it after seven days without a visit. The report link keeps the whole run, so copy it to keep a run for good or to open it elsewhere.</p>
            <h3 className="dx-h3">Analytics</h3>
            <p>The site counts page visits with Vercel Analytics, which uses no cookies. Report addresses are counted without the part after the <code>#</code>, so the run itself is never sent.</p>
          </section>
          <Footer />
        </article>
      </div>
    </div>
  );
}
