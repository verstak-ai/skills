// What a run's own dsh process says and whether it lives (graph @nks/nks-dev, node #10777):
// its NDJSON event file, its exit, its end by its own process group — never another's pid.
// A pid alone proves nothing after a restart: the process is ours only as a child this daemon
// started, or by its command line carrying this run's model overlay, unique per run.
import { execFile } from "node:child_process";
import { readFileSync } from "node:fs";

import { servesOther } from "./orchestra-dsh-group.ts";
import type { SeatHolder } from "./orchestra-reap-held.ts";
import type { Run } from "./orchestra-runs.ts";

export { servesOther } from "./orchestra-dsh-group.ts";

/** Exits this process saw, by pid: a restarted daemon finds the pid gone instead. */
export const exits = new Map<number, string>();
/** Children this process started and has not yet seen exit. */
export const children = new Set<number>();

const commandOf = (pid: number): Promise<string | null> =>
  new Promise((done) =>
    execFile(
      "ps",
      ["-o", "command=", "-p", String(pid)],
      { windowsHide: true, timeout: 5_000 },
      (e, out) => done(e ? null : String(out)),
    ),
  );

/** The process's birth time as ps tells it (#12752): pid and birth time name one process; null —
 * no such process or no ps. */
export const birthOf = (pid: number): Promise<string | null> =>
  new Promise((done) =>
    execFile(
      "ps",
      ["-o", "lstart=", "-p", String(pid)],
      { windowsHide: true, timeout: 5_000 },
      (e, out) => done(e ? null : String(out).trim() || null),
    ),
  );

/** Proven ours and alive; no ps, another command, another birth time, an error — not ours. */
async function ours(r: Run): Promise<boolean> {
  const d = r.dsh;
  if (!d || exits.has(d.pid)) return false;
  // A row that carries the birth time: a pid born at another time is another process (#12752).
  if (d.born && (await birthOf(d.pid)) !== d.born) return false;
  if (children.has(d.pid)) return true;
  if (!d.model) return false;
  return (await commandOf(d.pid))?.includes(d.model) ?? false;
}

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
 * not proven ours is an unknown exit. */
export async function dshExit(r: Run): Promise<string | undefined> {
  if (!r.dsh) return undefined;
  const seen = exits.get(r.dsh.pid);
  if (seen) return seen;
  return (await ours(r)) ? undefined : "unknown";
}

/** End the run's own process group — only while it is proven ours and alive, and, given the
 * daemon's seat holders, only while it serves no other live session (#12817). */
export async function dshTerminate(
  r: Run,
  why: string,
  holders?: () => SeatHolder[],
): Promise<void> {
  if (!r.dsh || r.dsh.terminated || !(await ours(r))) return;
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

/** One observation of a live dsh run: events read, a confirmed stop ends its own process; true
 * when its exit is newly seen — the caller records it as the client's exit. */
export async function observeDsh(r: Run, holders?: () => SeatHolder[]): Promise<boolean> {
  if (!r.dsh || r.dsh.exit) return false;
  const seen = dshEvents(r.dsh.events);
  if (seen.session && !r.dsh.session) r.dsh.session = seen.session;
  if (seen.final) r.dsh.final = seen.final;
  if (r.stop_outcome === "stopped") await dshTerminate(r, "stopped", holders);
  const exit = await dshExit(r);
  if (!exit) return false;
  r.dsh.exit = exit;
  return true;
}

/** A run gone wrong after its session: its final not completed, or a non-zero exit — never
 * our own termination nor an unknown exit. */
export function dshFailure(r: Run): string | undefined {
  const d = r.dsh;
  if (!d?.session || !d.exit || d.terminated) return undefined;
  if (d.final && d.final !== "completed") return `dsh_final_${d.final}`;
  return d.exit === "0" || d.exit === "unknown" ? undefined : `dsh_exit_${d.exit}`;
}

/** Our dsh process exited and the tape, read after it, shows no seat: the run ends, nothing
 * to stop (#10777). True — ended here. */
export function endDshUnseated(r: Run, live: boolean): boolean {
  if (!r.dsh?.exit || !r.tree?.exit || r.standing_id || !live) return false;
  r.state = "ended";
  r.why = dshFailure(r) ?? `dsh_ended_${r.dsh.final ?? "no_final"}`;
  return true;
}
