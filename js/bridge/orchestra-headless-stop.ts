// The stop of a headless run's process (graph @nks/nks-dev, nodes #12904, #12906, #7522), under
// the two rules of orchestra-proc-state.ts: every process is the pair (pid, birth) — the tree is
// taken only when its root is the run's very process, each member is signalled only while it is
// still that pair, and the stop is done when every captured pair is gone; a reading that failed
// is unknown — nothing is sent on it, nothing taken for done, the reason stands and the next pass
// reads again. What survives SIGTERM past the grace — Codex's and agy's tool commands are left as
// orphans by their harness (#12906) — gets SIGKILL, with whatever it started since, on every pass
// until the whole captured set is gone: no orphan stays.
import { envName } from "../delivery/index.ts";
import { PROC_IO, type ProcIo, same, stateOf, subtreeOf } from "./orchestra-proc-state.ts";
import { type Proc, signalTree } from "./orchestra-proc-tree.ts";
import type { Run } from "./orchestra-runs.ts";

/** The grace between SIGTERM and SIGKILL of a run's tree (#7522). */
export const FORCE_MS = Number(process.env[envName("ORDER_FORCE_MS")]) || 10_000;

/** SIGTERM to the run's tree. `checked` — the snapshot a seat-holder check already judged
 * (orchestra-dsh-group.ts `checkedTree`): exactly it is signalled, no fresh one taken. */
export async function stopTree(
  r: Run,
  why: string,
  io: ProcIo = PROC_IO,
  checked?: Proc[],
): Promise<void> {
  const d = r.dsh;
  if (!d) return;
  if (!d.born) {
    d.spared = "process_birth_unrecorded";
    return;
  }
  let tree = checked;
  if (!tree) {
    const sub = await subtreeOf({ pid: d.pid, born: d.born }, io);
    if ("unknown" in sub) {
      d.spared = sub.unknown;
      return;
    }
    // The run's process is gone (or its pid is another's): nothing to signal, the exit decides.
    if (!("tree" in sub)) return;
    tree = sub.tree;
  }
  const got = await signalTree(tree, "SIGTERM", io);
  d.signalled = { why, at: new Date().toISOString(), tree };
  if (got.failed.length) d.signal_failed = got.failed.join(", ");
  else delete d.signal_failed;
  await confirmStop(r, Date.now(), io);
}

/** The signalled set read again, pair by pair: every captured pair gone — the stop is done.
 * True — done. Past the grace, each pass sends SIGKILL to the survivors and what they started. */
export async function confirmStop(
  r: Run,
  now = Date.now(),
  io: ProcIo = PROC_IO,
): Promise<boolean> {
  const d = r.dsh;
  if (!d?.signalled) return false;
  if (d.terminated) return true;
  const alive: Proc[] = [];
  for (const p of d.signalled.tree) {
    const s = await stateOf(p, io);
    if ("unknown" in s) {
      d.confirm_unread = `${p.pid} ${s.unknown}`;
      return false;
    }
    if ("alive" in s) alive.push(p);
  }
  delete d.confirm_unread;
  if (!alive.length) {
    d.terminated = d.signalled.why;
    return true;
  }
  if (now - Date.parse(d.signalled.at) >= FORCE_MS) await escalate(d, alive, now, io);
  return false;
}

/** SIGKILL to the survivors and what each started since: each survivor's subtree taken only when
 * its root is that very pair — another birth there: the survivor is gone, nothing of the pid is
 * touched (`forced.skipped`); a snapshot not read: nothing sent for it, the next pass tries again
 * (`forced.unknown`). What it finds joins the set whose end confirms the stop, as pairs. */
async function escalate(
  d: NonNullable<Run["dsh"]>,
  alive: Proc[],
  now: number,
  io: ProcIo,
): Promise<void> {
  const kill: Proc[] = [];
  const skipped: number[] = [];
  const unknown: string[] = [];
  for (const p of alive) {
    const sub = await subtreeOf(p, io);
    if ("unknown" in sub) unknown.push(`${p.pid} ${sub.unknown}`);
    else if (!("tree" in sub)) skipped.push(p.pid);
    else for (const q of sub.tree) if (!kill.some((k) => same(k, q))) kill.push(q);
  }
  const signalled = d.signalled;
  if (signalled)
    for (const q of kill) if (!signalled.tree.some((t) => same(t, q))) signalled.tree.push(q);
  const got = await signalTree(kill, "SIGKILL", io);
  const before = d.forced;
  d.forced = {
    at: before?.at ?? new Date(now).toISOString(),
    pids: [...new Set([...(before?.pids ?? []), ...got.sent])],
    ...(skipped.length ? { skipped } : {}),
    ...(unknown.length ? { unknown } : {}),
  };
  if (got.failed.length) d.signal_failed = got.failed.join(", ");
}
