// The two rules every own-process site keeps (graph @nks/nks-dev, nodes #12904, #12752, #7522):
// R1 — a process is named, and confirmed gone, only by its pair (pid, birth time): another birth
// on the pid means the captured process is gone, and the newcomer is never touched. R2 — a read
// that failed (ps refused or timed out, a tree not read) is unknown: neither gone nor alive, no
// signal, no binding, no "stopped" taken on it — the next pass reads again, the reason stands.
// Every site — signal, wait for exit, seat binding, descendants, escalation, order, hang — reads
// the process through this one result.
import {
  type Birth,
  captureTree,
  type Proc,
  readBirth,
  readBirthSync,
} from "./orchestra-proc-tree.ts";

/** A captured process now: the same pair alive, gone, or unknown with the read's reason. */
export type ProcState = { alive: Proc } | { gone: true } | { unknown: string };

/** What the sites read and do — given apart for the probes of exact readings. */
export interface ProcIo {
  birth: (pid: number) => Promise<Birth>;
  /** The signal-time reading of one pid, synchronous (orchestra-proc-tree.ts `signalTree`). */
  birthNow?: (pid: number) => Birth;
  capture: (root: number) => Promise<Proc[] | null>;
  kill: (pid: number, signal: NodeJS.Signals) => void;
}
export const PROC_IO: ProcIo = {
  birth: readBirth,
  birthNow: readBirthSync,
  capture: (root) => captureTree(root),
  kill: (pid, s) => process.kill(pid, s),
};

export const same = (a: Proc, b: Proc): boolean => a.pid === b.pid && a.born === b.born;

/** The captured process as it reads now (R1, R2). */
export async function stateOf(p: Proc, io: ProcIo = PROC_IO): Promise<ProcState> {
  const b = await io.birth(p.pid);
  if ("unread" in b) return { unknown: b.unread };
  return "born" in b && b.born === p.born ? { alive: p } : { gone: true };
}

/** The captured process's subtree now, taken only when the snapshot's root is that very pair:
 * another birth there — gone; the table not read — unknown. */
export async function subtreeOf(
  p: Proc,
  io: ProcIo = PROC_IO,
): Promise<{ tree: Proc[] } | { gone: true } | { unknown: string }> {
  const tree = await io.capture(p.pid);
  if (!tree) return { unknown: "process_tree_unread" };
  if (!tree.length || !same(tree[0], p)) return { gone: true };
  return { tree };
}
