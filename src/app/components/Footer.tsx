import { Brand, ThemeSwitch } from "./TopBar";
import { navigate } from "../lib";

/** Opens the setup row on the home page (and scrolls to it). */
export const OPEN_SETUP = "cadence:setup";

const REPO = "https://github.com/jacobcollado/cadence";

const LINKS: { label: string; href: string; internal?: boolean }[] = [
  { label: "Documentation", href: "/docs", internal: true },
  { label: "Demo", href: "/demo.html" },
  { label: "GitHub", href: REPO },
  { label: "npm", href: "https://www.npmjs.com/package/cadence-probe" },
  { label: "X", href: "https://x.com/byjacooob" },
];

/** Footer on every page, one row: the logo and who makes it, then the links
 *  and the theme toggle (as text). It wraps on phones. */
export function Footer() {
  return (
    <footer className="footer">
      <div className="footer-row">
        <div className="footer-who">
          <Brand />
          <span>by <a href="https://byinertia.com" target="_blank" rel="noopener">Inertia</a>, <a href={`${REPO}/blob/main/LICENSE`} target="_blank" rel="noopener">MIT</a></span>
        </div>
        <nav className="footer-links" aria-label="Links">
          {LINKS.map((l) => l.internal
            ? <a key={l.label} href={l.href} onClick={(e) => { e.preventDefault(); navigate(l.href); }}>{l.label}</a>
            : <a key={l.label} href={l.href} target="_blank" rel="noopener">{l.label}</a>)}
          <ThemeSwitch />
        </nav>
      </div>
    </footer>
  );
}
