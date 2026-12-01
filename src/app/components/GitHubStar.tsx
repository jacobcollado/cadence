import { IconBrandGithub } from "@tabler/icons-react";
import { useEffect, useState } from "react";
import { Flip } from "./ui";

const REPO = "jacobcollado/cadence";
const KEY = "cadence.stars";

// One request per page load, shared by every star button on the page. Coming
// back to the tab asks again, at most once a minute.
let pending: Promise<number | null> | null = null;
let askedAt = 0;

function fetchStars(): Promise<number | null> {
  if (pending && Date.now() - askedAt < 60_000) return pending;
  askedAt = Date.now();
  pending = fetch(`https://api.github.com/repos/${REPO}`, { cache: "no-store" })
    .then((r) => (r.ok ? r.json() : null))
    .then((d) => (typeof d?.stargazers_count === "number" ? d.stargazers_count : null))
    .catch(() => null);
  return pending;
}

/**
 * Star count from GitHub, fetched fresh on every visit. The last known count
 * shows right away and updates when the answer lands. Null while the repo is
 * private, since GitHub won't say.
 */
function useStars(): number | null {
  const [stars, setStars] = useState<number | null>(() => {
    try {
      const v = localStorage.getItem(KEY);
      return v === null ? null : Number(v);
    } catch {
      return null;
    }
  });
  useEffect(() => {
    let live = true;
    const refresh = () =>
      fetchStars().then((n) => {
        if (!live || n === null) return;
        setStars(n);
        try {
          localStorage.setItem(KEY, String(n));
        } catch {}
      });
    const onShow = () => document.visibilityState === "visible" && refresh();
    refresh();
    document.addEventListener("visibilitychange", onShow);
    return () => {
      live = false;
      document.removeEventListener("visibilitychange", onShow);
    };
  }, []);
  return stars;
}

function format(n: number): string {
  return n >= 1000 ? `${+(n / 1000).toFixed(1)}k` : String(n);
}

/** Link to the repo with its star count. `compact` shows only the GitHub mark. */
export function GitHubStar({ compact = false }: { compact?: boolean }) {
  const stars = useStars();
  return (
    <a className="gh-star" data-compact={compact || undefined} title={compact ? "Star on GitHub" : undefined} href={`https://github.com/${REPO}`} target="_blank" rel="noopener" aria-label={stars === null ? "Star Cadence on GitHub" : `Star Cadence on GitHub, ${stars} stars`}>
      <IconBrandGithub size={14} stroke={2} aria-hidden="true" />
      {!compact && <span>Star</span>}
      {!compact && stars !== null && <Flip className="gh-count num" text={format(stars)} />}
    </a>
  );
}
