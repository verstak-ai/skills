// Whether the process a run names is the run's own (graph @nks/nks-dev, nodes #10777, #12752,
// #12904), read through the one result of orchestra-proc-state.ts: a child this daemon started,
// known by its pair (pid, birth) — or, while its birth is not read, by the run it was started for —
// or the pair the launch recorded whose command line carries what is unique to the run: dsh's
// model overlay, a headless launch's mark as the whole token after its marker flag. A headless row
// without its birth has no pair to prove, and one whose pair lives without the mark is not
// provably ours: unknown, never acted on. A ps that did not answer is unknown, never gone.
import { execFile } from "node:child_process";

import { HEADLESS, isHeadless } from "./orchestra-headless.ts";
import { PROC_IO, type ProcIo, type ProcState, stateOf } from "./orchestra-proc-state.ts";
import type { Run } from "./orchestra-runs.ts";

/** A child this process started and has not seen exit: its birth (null — not read yet) and the
 * events file of the run it was started for — its run, while the birth is not known. */
export interface OwnChild {
  born: string | null;
  events: string;
}
/** Children this process started and has not yet seen exit, by pid (a live unreaped child's pid
 * names no one else); a row is matched to one only by the pair (R1). */
export const children = new Map<number, OwnChild>();
/** Exits this process saw, by the child's identity (`ownKey`): a restarted daemon finds the
 * pid gone instead, and an old row on a reused pid never gets a new child's exit. */
export const exits = new Map<string, string>();

/** One child's identity: its pair; while its birth is not read, the pid and its run. */
export const ownKey = (pid: number, born: string | null | undefined, events: string): string =>
  born ? `${pid} ${born}` : `${pid} run:${events}`;

type Dsh = NonNullable<Run["dsh"]>;
const keyOf = (d: Dsh): string => ownKey(d.pid, d.born, d.events);

/** The exit this process saw of the row's own child; undefined — none seen. */
export const exitOf = (d: Dsh): string | undefined => exits.get(keyOf(d));

/** The live child the row names: the same pair, or — a birth not read on either side — the same
 * run. A child of another birth or another run on the row's pid is not the row's. */
const childOf = (d: Dsh): OwnChild | undefined => {
  const c = children.get(d.pid);
  if (!c) return undefined;
  if (c.born && d.born) return c.born === d.born ? c : undefined;
  return c.events === d.events ? c : undefined;
};

type Command = { command: string } | { gone: true } | { unread: string };

const readCommand = (pid: number): Promise<Command> =>
  new Promise((done) =>
    execFile(
      "ps",
      ["-o", "command=", "-p", String(pid)],
      { windowsHide: true, timeout: 5_000 },
      (e, out) => {
        const text = String(out ?? "");
        if (!e) return done(text.trim() ? { command: text } : { gone: true });
        if (e.code === 1 && !text.trim()) return done({ gone: true });
        done({
          unread: e.killed || e.signal ? "ps_timeout" : `ps_exit_${String(e.code ?? "unknown")}`,
        });
      },
    ),
  );

/** The run's own process now: alive (its pair), gone (exited, or the pid is another's), or
 * unknown with the reason. */
export async function runProcess(r: Run, io: ProcIo = PROC_IO): Promise<ProcState> {
  const d = r.dsh;
  if (!d || exits.has(keyOf(d))) return { gone: true };
  const harness = r.harness;
  const flag = isHeadless(harness) ? HEADLESS[harness].markFlag : null;
  const child = childOf(d);
  if (child) {
    if (!d.born && child.born) d.born = child.born;
    // A recorded birth is read as before: a ps that did not answer is unknown, for dsh too. A
    // reading of gone while the child is still unreaped (its exit event not run, its pid nobody
    // else's) is a ps that did not list it — a zombie, a birth read another way: it is alive
    // until its own exit event says how it ended (#12946).
    if (d.born) {
      const now = await stateOf({ pid: d.pid, born: d.born }, io);
      const unreaped = children.get(d.pid) === child;
      return "gone" in now && unreaped ? { alive: { pid: d.pid, born: d.born } } : now;
    }
    // Our own unreaped child whose birth was not read: read now. Seen exit meanwhile — its
    // reading may be of another process: gone. Not read — a headless run has no pair to act by
    // (R2); dsh keeps its reading: alive.
    const b = await io.birth(d.pid);
    if (children.get(d.pid) !== child) return { gone: true };
    if ("born" in b) child.born = d.born = b.born;
    else if (flag) return { unknown: "unread" in b ? b.unread : "birth_unread" };
    return { alive: { pid: d.pid, born: d.born ?? "" } };
  }
  if (flag && !d.born) return { unknown: "birth_unrecorded" };
  if (d.born) {
    const now = await stateOf({ pid: d.pid, born: d.born }, io);
    if (!("alive" in now)) return now;
  }
  // The pair lives: whose it is, its command line tells. A headless pair without its mark is
  // not provably ours — missing proof of ownership is no proof of exit (unknown).
  const mark = flag ? d.mark : d.model;
  if (!mark) return flag ? { unknown: "mark_unrecorded" } : { gone: true };
  const c = await readCommand(d.pid);
  if ("unread" in c) return { unknown: c.unread };
  if (!("command" in c)) return { gone: true };
  const tokens = c.command.trim().split(/\s+/);
  const ours = flag
    ? tokens.some((t, i) => t === flag && tokens[i + 1] === mark)
    : c.command.includes(mark);
  if (ours) return { alive: { pid: d.pid, born: d.born ?? "" } };
  return flag ? { unknown: "ownership_unproven" } : { gone: true };
}
