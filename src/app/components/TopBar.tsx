import type { ReactNode } from "react";
import { navigate } from "../lib";
import { setTheme, useTheme } from "../theme";
import { Flip, Mark } from "./ui";
import { GitHubStar } from "./GitHubStar";

/** The logo, which is also the way home. */
export function Brand() {
  return (
    <a href="/" className="brand" aria-label="Cadence, home" onClick={(e) => { e.preventDefault(); navigate("/"); }}>
      <Mark /><span className="brand-word">cadence</span>
    </a>
  );
}

/** Light or dark, as text: one quiet button naming the theme it switches
 *  to. The words flip upward when it changes. */
export function ThemeSwitch() {
  const theme = useTheme();
  const next = theme === "dark" ? "light" : "dark";
  return (
    <button className="theme-text" aria-label={`Switch to ${next} theme`} onClick={() => setTheme(next)}>
      <Flip text={next === "light" ? "Light mode" : "Dark mode"} />
    </button>
  );
}

/** The top bar. On the Docs page (`docs`) it drops its Docs link, and on
 *  wide screens it gives way to the sidebar, which carries the logo and Star. */
export function TopBar({ children, docs }: { children?: ReactNode; docs?: boolean }) {
  return (
    <div className="topbar" data-docs={docs || undefined}>
      <Brand />
      <span className="spacer" />
      {children}
      {!docs && <a href="/docs" className="topbar-link" onClick={(e) => { e.preventDefault(); navigate("/docs"); }}>Documentation</a>}
      <GitHubStar />
    </div>
  );
}
