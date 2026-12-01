import { IconChevronRight } from "@tabler/icons-react";
import { useState, type ReactNode } from "react";
import { CopyButton } from "./ui";

// The install steps: only what you type. The install command in a sunk well,
// picked by package manager from a small sunk switch, then the two lines to
// add to your root layout in a second well, under the file's name. Each well
// has its copy badge in its corner. No surrounding layout: you know where
// your root layout is.

const PACKAGE = "cadence-probe";
const MANAGERS = [
  { id: "npm", cmd: `npm install ${PACKAGE}` },
  { id: "pnpm", cmd: `pnpm add ${PACKAGE}` },
  { id: "yarn", cmd: `yarn add ${PACKAGE}` },
  { id: "bun", cmd: `bun add ${PACKAGE}` },
] as const;
type Manager = (typeof MANAGERS)[number]["id"];
const KEY = "cadence.pm";

/** The lines you add to the root layout. */
const ADD = [`import { Cadence } from "${PACKAGE}/react";`, "<Cadence />"];

export function Install({ onCopy }: { onCopy?: () => void } = {}) {
  const [pm, setPm] = useState<Manager>(() => {
    try {
      const saved = localStorage.getItem(KEY);
      return MANAGERS.some((m) => m.id === saved) ? (saved as Manager) : "npm";
    } catch {
      return "npm";
    }
  });
  const pick = (id: Manager) => {
    setPm(id);
    try {
      localStorage.setItem(KEY, id);
    } catch {}
  };
  const cmd = MANAGERS.find((m) => m.id === pm)!.cmd;

  return (
    <div className="install">
      <div className="install-part">
        <div className="install-label">
          <span>Install</span>
          <div className="pm-switch" role="radiogroup" aria-label="Package manager">
            {MANAGERS.map((m) => (
              <button key={m.id} role="radio" aria-checked={pm === m.id} onClick={() => pick(m.id)}>{m.id}</button>
            ))}
          </div>
        </div>
        <div className="code-well">
          <pre><code><IconChevronRight className="tok-prompt" size={12} stroke={2} aria-hidden="true" />{highlightShell(cmd)}</code></pre>
          <CopyButton text={() => cmd} label="Copy" icon="copy" className="well-copy" onCopy={onCopy} />
        </div>
      </div>
      <div className="install-part">
        <div className="install-label">
          <span>Add to <span className="install-file">app/layout.tsx</span></span>
        </div>
        <div className="code-well">
          <pre><code>{ADD.map((l, i) => <span key={i} className="line">{highlightTsx(l)}</span>)}</code></pre>
          <CopyButton text={() => ADD.join("\n")} label="Copy" icon="copy" className="well-copy" onCopy={onCopy} />
        </div>
      </div>
    </div>
  );
}

function highlightShell(cmd: string): ReactNode {
  const [tool, verb, ...rest] = cmd.split(" ");
  return (
    <>
      <span className="tok-cmd">{tool}</span> <span className="tok-kw">{verb}</span> {rest.join(" ")}
    </>
  );
}

// Light highlighting: keywords and punctuation are muted, strings and tags
// stay in full ink.
const TOKENS = /("[^"]*")|\b(import|from|export|default|function|return)\b|(<\/?[A-Za-z][\w.]*|\/?>)|([{}();,])/g;

function highlightTsx(line: string): ReactNode {
  const out: ReactNode[] = [];
  let last = 0;
  for (const m of line.matchAll(TOKENS)) {
    if (m.index! > last) out.push(line.slice(last, m.index));
    const cls = m[1] ? "tok-str" : m[2] ? "tok-kw" : m[3] ? "tok-tag" : "tok-punct";
    out.push(<span key={m.index} className={cls}>{m[0]}</span>);
    last = m.index! + m[0].length;
  }
  if (last < line.length) out.push(line.slice(last));
  return out;
}
