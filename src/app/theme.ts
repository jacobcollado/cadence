import { useEffect, useState } from "react";

// Dark or light, chosen by the viewer and remembered. Until they choose, it's
// dark. index.html applies it before first paint.

export type Theme = "light" | "dark";

const KEY = "cadence.theme";
const CHANGE = "cadence:theme";

export function getTheme(): Theme {
  return document.documentElement.dataset.theme === "dark" ? "dark" : "light";
}

export function setTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  try {
    localStorage.setItem(KEY, theme);
  } catch {}
  dispatchEvent(new Event(CHANGE));
}

export function useTheme(): Theme {
  const [theme, set] = useState(getTheme);
  useEffect(() => {
    const update = () => set(getTheme());
    addEventListener(CHANGE, update);
    return () => removeEventListener(CHANGE, update);
  }, []);
  return theme;
}

/** A theme token's current value, for canvas drawing. */
export function token(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}
