// The process of one run the bridge raises itself (graph @nks/nks-dev, nodes #10777, #12904):
// started detached in the run's own tree (orchestra-own-spawn.ts), its NDJSON events into a
// private file. The session id is the first event's; the end is the turn's end and the exit
// (orchestra-dsh-proc.ts). A non-zero exit before the session is a refused launch, never retried
// (#7523). The pair rides the spawned-for environment variable, never the brief. What differs per
// harness — readiness, argv, the proof the pid is ours — comes prepared; `tag` names its codes
// (dsh_…, pi_…, claude_…).
import { writeFileSync } from "node:fs";

import { envName } from "../delivery/index.ts";
import { dshExit, dshTerminate, runEvents } from "./orchestra-dsh-proc.ts";
import { exitOf } from "./orchestra-own-proof.ts";
import { freshLife, restoreSlept, sleptOf } from "./orchestra-own-slept.ts";
import { spawnOwn } from "./orchestra-own-spawn.ts";
import { type Run, writeRuns } from "./orchestra-runs.ts";
import { rememberRuns } from "./orchestra-runs-delta.ts";
import { dropUnlaunched } from "./orchestra-tree-drop.ts";

const SESSION_MS = Number(process.env[envName("DSH_SESSION_MS")]) || 60_000;

export interface OwnPrepared {
  bin: string;
  argv: string[];
  events: string;
  stderr: string;
  /** dsh's model overlay: its path in the command line proves the pid ours. */
  model?: string;
  /** A headless launch's own mark, the token after its harness's marker flag: the same proof. */
  mark?: string;
  /** The process's environment over the daemon's (a headless run's auth dir). */
  env?: Record<string, string>;
  /** The session id the launch assigned (a headless harness's, #12904): the events must name
   * this one — another is never recorded and never resumed. */
  assigned?: string;
}
/** The launch as it will start, or the refusal's code — nothing started yet. `session` — the
 * slept session a continuation returns to. */
export type OwnPrepare = (run: Run, session: string | undefined) => OwnPrepared | { code: string };

export async function launchOwn(
  authDir: string,
  runs: Record<string, Run>,
  key: string,
  tag: string,
  prepare: OwnPrepare,
): Promise<string> {
  const run = runs[key];
  // A continuation (#10995) carries the slept run's session id into the same session again.
  // Its failure is not a launch failure: the sleep stands and the waking word waits for the
  // next tact.
  const slept = sleptOf(run);
  const session = slept?.dsh.session;
  const fail = (why: string, state: Run["state"] = "refused", snapshot = true): string => {
    if (slept) {
      if (snapshot) rememberRuns(authDir, runs);
      restoreSlept(run, slept, why);
      writeRuns(authDir, runs);
      return why;
    }
    run.state = state;
    run.why = why;
    writeRuns(authDir, runs);
    return why;
  };
  // Nothing started: the tree and the row go, a later tact raises the call again (#10598).
  const unstarted = async (why: string): Promise<string> => {
    if (slept) return fail(why);
    const kept = await dropUnlaunched(authDir, runs, key);
    return kept ? fail(`${why}, ${kept}`, "ambiguity") : `${why}, retry`;
  };
  // Every failure before the process starts goes the same way back: the sleep stands whole, or
  // the unstarted row and tree go (review of #12904, finding 5).
  let got: OwnPrepared | { code: string };
  try {
    got = prepare(run, session);
    // The event file starts over: the wait below observes THIS process, not the slept one's
    // leftovers. Laid before the row changes, so its failure changes nothing.
    if (session && !("code" in got)) writeFileSync(got.events, "", { mode: 0o600 });
  } catch {
    got = { code: `${tag}_prepare_failed` };
  }
  if ("code" in got) return unstarted(got.code);
  if (session) {
    run.wakes = (run.wakes ?? 0) + 1;
    writeRuns(authDir, runs);
    freshLife(run);
  }
  const spawned = await spawnOwn(run, got);
  if (!spawned) return unstarted(`${tag}_spawn_failed`);
  // The process is named by pid and birth time (#12752): a later end is recognised by both.
  const { pid: started, born } = spawned;
  run.dsh = {
    pid: started,
    ...(born ? { born } : {}),
    events: got.events,
    ...(got.model ? { model: got.model } : {}),
    ...(got.mark ? { mark: got.mark } : {}),
    ...(got.assigned ? { assigned: got.assigned } : {}),
    ...(session ? { session } : {}),
  };
  run.state = "launched";
  writeRuns(authDir, runs);
  for (const until = Date.now() + SESSION_MS; Date.now() < until;) {
    const seen = runEvents(run);
    if (seen.session && got.assigned && seen.session !== got.assigned) {
      // Another session than the one assigned: never the run's, never resumed — the process
      // ends, and the row, live, is led by the observer to its end (dshFailure names it).
      run.dsh.mismatch = seen.session;
      delete run.dsh.session;
      await dshTerminate(run, "session_mismatch");
      run.state = "launched";
      run.why = `${tag}_session_mismatch`;
      writeRuns(authDir, runs);
      return run.why;
    }
    if (seen.session) {
      run.dsh.session = seen.session;
      writeRuns(authDir, runs);
      return "launched";
    }
    const exit = await dshExit(run);
    if (exit) {
      rememberRuns(authDir, runs);
      run.dsh.exit = exit;
      run.closed = "client_exited";
      if (run.tree) run.tree.exit = new Date().toISOString();
      return fail(`${tag}_exit_${exit}`, "refused", false);
    }
    await new Promise((done) => setTimeout(done, 100));
  }
  // No session within the window: the process is ours and ends; its exit frees the slot.
  await dshTerminate(run, "no_session");
  if (slept && exitOf(run.dsh) === undefined) {
    // SIGTERM proves no exit, and the attempt's process may still live: restoring the sleep
    // here would orphan it and free its slot. The row stays live with the new pid and holds
    // the slot; the ordinary observer leads it, and the exit path decides again — a clean
    // exit with the case open re-arms the sleep, anything else ends as usual (#10995 rev 4).
    run.state = "launched";
    run.why = `${tag}_no_session`;
    writeRuns(authDir, runs);
    return run.why;
  }
  return fail(`${tag}_no_session`, "launched");
}
