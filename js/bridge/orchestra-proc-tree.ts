// The process tree of a headless run (graph @nks/nks-dev, nodes #12904, #12902, #12900, #12752):
// the harness leads no group the stop could put out — its MCP server and its tool commands live in
// groups of their own — so the run's processes are the harness and its descendants, captured with
// their birth times from one reading of the parent links. Each captured pid is checked again by
// its birth time right before its own signal: a pid born at another time is another process.
import { execFile, execFileSync } from "node:child_process";

/** One process as captured: a pid with its birth time. */
export interface Proc {
  pid: number;
  born: string;
}
type Table = Map<number, { ppid: number; born: string }>;

/** A pid's birth as read: born at a time, gone (ps answered: no such process), or not read. */
export type Birth = { born: string } | { gone: true } | { unread: string };

/** The process's birth time as ps tells it (#12752): pid and birth time name one process. ps
 * answers a pid it does not know with exit 1 and nothing; anything else is no answer. */
export const readBirth = (pid: number): Promise<Birth> =>
  new Promise((done) =>
    execFile(
      "ps",
      ["-o", "lstart=", "-p", String(pid)],
      { windowsHide: true, timeout: 5_000 },
      (e, out) => {
        const text = String(out ?? "").trim();
        if (!e) return done(text ? { born: text } : { gone: true });
        if (e.code === 1 && !text) return done({ gone: true });
        done({
          unread: e.killed || e.signal ? "ps_timeout" : `ps_exit_${String(e.code ?? "unknown")}`,
        });
      },
    ),
  );

/** The same reading, synchronously: what runs between its answer and the caller's next step is
 * nothing of this process — the signal-time check of a pid (`signalTree`). */
export function readBirthSync(pid: number): Birth {
  try {
    const out = execFileSync("ps", ["-o", "lstart=", "-p", String(pid)], {
      encoding: "utf8",
      timeout: 2_000,
      windowsHide: true,
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
    return out ? { born: out } : { gone: true };
  } catch (e) {
    const err = e as { status?: number | null; signal?: string | null; stdout?: unknown };
    if (err.status === 1 && !String(err.stdout ?? "").trim()) return { gone: true };
    return { unread: err.signal ? "ps_timeout" : `ps_exit_${String(err.status ?? "unknown")}` };
  }
}

/** The birth time, or null — gone or not read (where the two need not be told apart). */
export const birthOf = async (pid: number): Promise<string | null> => {
  const b = await readBirth(pid);
  return "born" in b ? b.born : null;
};

/** A birth as given: a tagged reading, or a bare time (null — none). */
export const asBirth = (b: Birth | string | null): Birth =>
  typeof b === "string" ? { born: b } : (b ?? { gone: true });

/** Every process's parent and birth time from one ps reading; null — not read. */
const table = (): Promise<Table | null> =>
  new Promise((done) =>
    execFile(
      "ps",
      ["-A", "-o", "pid=,ppid=,lstart="],
      { windowsHide: true, timeout: 5_000, maxBuffer: 16 * 1024 * 1024 },
      (e, out) => {
        if (e) return done(null);
        const rows: Table = new Map();
        for (const line of String(out).split("\n")) {
          const m = /^\s*(\d+)\s+(\d+)\s+(\S.*\S)\s*$/.exec(line);
          if (m) rows.set(Number(m[1]), { ppid: Number(m[2]), born: m[3] });
        }
        done(rows.size ? rows : null);
      },
    ),
  );

/** The root first, then its descendants, each with its birth time; [] — the root is gone; null —
 * the table was not read. */
export async function captureTree(root: number, read = table): Promise<Proc[] | null> {
  const rows = await read();
  if (!rows) return null;
  const top = rows.get(root);
  if (!top) return [];
  const kids = new Map<number, Proc[]>();
  for (const [pid, r] of rows)
    kids.set(r.ppid, [...(kids.get(r.ppid) ?? []), { pid, born: r.born }]);
  const tree: Proc[] = [{ pid: root, born: top.born }];
  for (let i = 0; i < tree.length; i++)
    for (const kid of kids.get(tree[i].pid) ?? [])
      if (!tree.some((p) => p.pid === kid.pid)) tree.push(kid);
  return tree;
}

export interface Signalled {
  sent: number[];
  /** Gone, or born again at another time — not the captured process. */
  skipped: number[];
  /** `<pid> <code>` of a signal refused. */
  failed: string[];
}

/** The signal to every captured process still born as captured, the descendants before the
 * root — each by its own pid, never by group. The check and the kill are two steps (no pidfd on
 * macOS to make them one): the window is kept minimal — that one pid's birth is read again
 * synchronously (`birthNow`) right before its kill, nothing awaited between — not closed. */
export async function signalTree(
  tree: Proc[],
  signal: NodeJS.Signals,
  {
    birth = readBirth,
    birthNow,
    kill = (pid: number, s: NodeJS.Signals) => process.kill(pid, s),
  }: {
    birth?: (pid: number) => Promise<Birth | string | null>;
    birthNow?: (pid: number) => Birth;
    kill?: (pid: number, s: NodeJS.Signals) => void;
  } = {},
): Promise<Signalled> {
  const out: Signalled = { sent: [], skipped: [], failed: [] };
  for (const p of [...tree].reverse()) {
    const b = birthNow ? birthNow(p.pid) : asBirth(await birth(p.pid));
    // Not read — not verified: no signal, and said so.
    if ("unread" in b) {
      out.failed.push(`${p.pid} ${b.unread}`);
      continue;
    }
    if (!("born" in b) || b.born !== p.born) {
      out.skipped.push(p.pid);
      continue;
    }
    try {
      kill(p.pid, signal);
      out.sent.push(p.pid);
    } catch (e) {
      const code = (e as NodeJS.ErrnoException).code ?? "unknown";
      if (code === "ESRCH") out.skipped.push(p.pid);
      else out.failed.push(`${p.pid} ${code}`);
    }
  }
  return out;
}
