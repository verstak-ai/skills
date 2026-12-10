// The birth of each daemon session's thin bridge (graph @nks/nks-dev, nodes #12904, #12752,
// #12817): a seat holder is matched to a process by its pair (pid, birth), never by its pid alone
// — a bridge gone and its pid reused by another process is no holder of that process's tree. The
// birth is read when the session's hello comes and kept only while the session still names that
// pid after the reading; not read — read again while the session is attached. The residual: a
// bridge that died, was reaped and had its pid reused within that one reading, before the daemon
// saw its session end, would lend the newcomer its seat — milliseconds, not closed.
import { readBirth } from "./orchestra-proc-tree.ts";

const births = new Map<string, { pid: number; born: string }>();
const reading = new Set<string>();

const read = (pids: Map<string, number>, id: string, pid: number): void => {
  if (reading.has(id)) return;
  reading.add(id);
  void readBirth(pid).then((b) => {
    reading.delete(id);
    if ("born" in b && pids.get(id) === pid) births.set(id, { pid, born: b.born });
  });
};

/** The session's bridge pid, its birth read alongside. */
export function noteBridge(pids: Map<string, number>, id: string, pid: number): void {
  pids.set(id, pid);
  births.delete(id);
  read(pids, id, pid);
}

export function forgetBridge(pids: Map<string, number>, id: string): void {
  pids.delete(id);
  births.delete(id);
}

/** The birth the daemon read for this session's bridge at its hello, while it still names `pid`;
 * undefined — not read (yet). */
export const bornOfSession = (id: string, pid: number): string | undefined => {
  const b = births.get(id);
  return b && b.pid === pid ? b.born : undefined;
};

/** The bridge's birth; undefined — not read (read again when `attached`). */
export function bridgeBorn(
  pids: Map<string, number>,
  id: string,
  pid: number,
  attached: boolean,
): string | undefined {
  const b = births.get(id);
  if (b && b.pid === pid) return b.born;
  if (attached) read(pids, id, pid);
  return undefined;
}
