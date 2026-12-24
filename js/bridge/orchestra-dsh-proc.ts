// What a run's own process says and whether it lives (graph @nks/nks-dev, nodes #10777, #12904):
// its NDJSON event file, its exit, its end — dsh's by its own process group, a headless
// harness's by its process tree — never another's pid. A pid alone proves nothing after a
// restart: whether the process is ours is orchestra-own-proof.ts's to say.
import { readFileSync } from "node:fs";

import { checkedTree, servesOther } from "./orchestra-dsh-group.ts";
import { headlessTurn, isHeadless, ownTag } from "./orchestra-headless.ts";
import { confirmStop, stopTree } from "./orchestra-headless-stop.ts";
import type { TurnRead } from "./orchestra-headless-types.ts";
import { exitOf, runProcess } from "./orchestra-own-proof.ts";
import type { ProcState } from "./orchestra-proc-state.ts";
import type { SeatHolder } from "./orchestra-reap-held.ts";
import type { Run } from "./orchestra-runs.ts";

export { servesOther } from "./orchestra-dsh-group.ts";
export { confirmStop } from "./orchestra-headless-stop.ts";
export { children, exits } from "./orchestra-own-proof.ts";
export { birthOf } from "./orchestra-proc-tree.ts";

/** What the run's event file said so far, read as its harness writes it. */
export const runEvents = (r: Run): TurnRead =>
  !r.dsh
    ? {}
    : isHeadless(r.harness)
      ? headlessTurn(r.harness, r.dsh.events)
      : dshEvents(r.dsh.events);

/** What the event file said so far: the first session id and the final reason. */
export function dshEvents(path: string): { session?: string; final?: string } {
  let text: string;
  try {
    text = readFileSync(path, "utf8");
  } catch {
    return {};
  }
  const out: { session?: string; final?: string } = {};
  for (const line of text.split("\n")) {
    let e: { type?: unknown; sessionId?: unknown; reason?: { kind?: unknown } };
    try {
      e = JSON.parse(line) as typeof e;
    } catch {
      continue;
    }
    const id = typeof e.sessionId === "string" && e.sessionId ? e.sessionId.slice(0, 128) : "";
    if (e.type === "session" && id && !out.session) out.session = id;
    if (e.type === "final")
      out.final = typeof e.reason?.kind === "string" ? e.reason.kind.slice(0, 64) : "unknown";
  }
  return out;
}

/** The exit of the run's own process, or undefined while it is proven ours and alive; a process
 * not proven ours is an unknown exit. A headless run's unknown reading claims no exit (R2): the
 * next observation reads again (#12904). dsh, as before: an unknown reading is an unknown exit. */
export async function dshExit(r: Run): Promise<string | undefined> {
  if (!r.dsh) return undefined;
  const seen = exitOf(r.dsh);
  if (seen) return seen;
  const now = await runProcess(r);
  // The child's own exit event may land while the reading runs (#12946, CI under load): its code,
  // not an unknown exit read off a ps taken after the reap.
  const after = exitOf(r.dsh);
  if (after) return after;
  if ("alive" in now || ("unknown" in now && isHeadless(r.harness))) return undefined;
  return "unknown";
}

/** The run's process now (orchestra-proc-state.ts): alive with its pair, gone, or unknown. */
export const processState = (r: Run): Promise<ProcState> => runProcess(r);

/** End the run's own process group — a headless harness's process tree (#12904) — only while it
 * is proven ours and alive, and, given the daemon's seat holders, only while it serves no other
 * live session (#12817). A headless reading that is unknown sends nothing and names its reason. */
export async function dshTerminate(
  r: Run,
  why: string,
  holders?: () => SeatHolder[],
): Promise<void> {
  if (!r.dsh || r.dsh.terminated) return;
  // A headless stop already sent is confirmed, not sent again: its root may be gone by now.
  if (r.dsh.signalled) return void (await confirmStop(r));
  const now = await runProcess(r);
  if ("unknown" in now && isHeadless(r.harness)) r.dsh.spared = `process_unknown ${now.unknown}`;
  if (!("alive" in now)) return;
  if (isHeadless(r.harness)) {
    // One snapshot for the check and the signal: what the check judged is all that is signalled.
    const checked = holders ? await checkedTree(r, holders) : null;
    if (checked && "kept" in checked) {
      r.dsh.spared = checked.kept;
      return;
    }
    delete r.dsh.spared;
    return stopTree(r, why, undefined, checked?.tree);
  }
  const kept = holders ? await servesOther(r, holders) : null;
  if (kept) {
    r.dsh.spared = kept;
    return;
  }
  delete r.dsh.spared;
  try {
    process.kill(-r.dsh.pid, "SIGTERM");
    r.dsh.terminated = why;
  } catch {
    /* gone meanwhile — the exit decides */
  }
}

/** The event file's word onto the row. */
function takeEvents(r: Run, d: NonNullable<Run["dsh"]>): void {
  const seen = runEvents(r);
  // A headless launch assigned its session: another one named is a mismatch, never the run's.
  if (seen.session && d.assigned && seen.session !== d.assigned) d.mismatch ??= seen.session;
  else if (seen.session && !d.session && !d.mismatch) d.session = seen.session;
  if (seen.final) d.final = seen.final;
}

/** One observation of a live dsh run: events read, a confirmed stop ends its own process; true
 * when its exit is newly seen — the caller records it as the client's exit. */
export async function observeDsh(r: Run, holders?: () => SeatHolder[]): Promise<boolean> {
  if (!r.dsh || r.dsh.exit) return false;
  takeEvents(r, r.dsh);
  if (r.stop_outcome === "stopped") await dshTerminate(r, "stopped", holders);
  const exit = await dshExit(r);
  if (!exit) return false;
  // The final may have been written after the read above, before the exit: no later pass reads
  // the file again, and a clean end without its final would not sleep (#10995).
  takeEvents(r, r.dsh);
  r.dsh.exit = exit;
  return true;
}

/** A run gone wrong after its session: its final not completed, or a non-zero exit — never
 * our own termination nor an unknown exit; a headless run whose events named another session
 * than assigned (#12904). Named by the run's harness (dsh_…, pi_…, claude_…). */
export function dshFailure(r: Run): string | undefined {
  const d = r.dsh;
  if (d?.mismatch && d.exit) return `${ownTag(r)}_session_mismatch`;
  if (d?.hung && d.exit) return `${ownTag(r)}_result_error_hung`;
  if (!d?.session || !d.exit || d.terminated || d.signalled) return undefined;
  if (d.final && d.final !== "completed") return `${ownTag(r)}_final_${d.final}`;
  return d.exit === "0" || d.exit === "unknown" ? undefined : `${ownTag(r)}_exit_${d.exit}`;
}

/** Our own process exited and the tape, read after it, shows no seat: the run ends, nothing
 * to stop (#10777). True — ended here. */
export function endDshUnseated(r: Run, live: boolean): boolean {
  if (!r.dsh?.exit || !r.tree?.exit || r.standing_id || !live) return false;
  r.state = "ended";
  r.why =
    (r.dsh.terminated === "no_seat" || r.dsh.signalled?.why === "no_seat") &&
    r.why?.startsWith(`${ownTag(r)}_no_seat_`)
      ? r.why
      : (dshFailure(r) ?? `${ownTag(r)}_ended_${r.dsh.final ?? "no_final"}`);
  return true;
}
