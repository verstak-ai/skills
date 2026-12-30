// A launch that failed after its call was taken (graph @nks/nks-dev, #14522): the queue no
// longer hands the call out, so the row itself is what a later tact launches again. A failed
// `bb thread spawn` may still have made its thread (a lost answer): bb's own list is asked first
// (orchestra-bb-threads.ts) — a thread found is adopted, an unread list launches nothing. The
// repeat passes a fresh raise's own gates against the descriptions of this tact: an admission
// withdrawn refuses the row, a full limit waits. After LAUNCH_TRIES failures, or near the api's
// own return of an unseated take as a new call (10 min, #12746), the row is refused too: its tree
// goes, its slot is free, the case is told (refuseTaken). An unread bb thread list keeps the
// row in ambiguity at the bound, as a spawn timeout does. A call whose take itself was not
// confirmed (`untaken`) goes the same way from its beginning: take, tree, launch.
import { ORCHESTRA } from "../delivery/index.ts";
import { words } from "../shared/lang.ts";
import { limitedUntil, RATE_LIMIT } from "../shared/provider-limit.ts";
import { bbReady } from "./orchestra-bb.ts";
import type { BbSeen } from "./orchestra-bb-gate.ts";
import { launchBb } from "./orchestra-bb-proc.ts";
import { madeThread } from "./orchestra-bb-threads.ts";
import { orchestraAdmitted, readOrchestraFlag } from "./orchestra-flag.ts";
import { launchAdmitted } from "./orchestra-launch-admitted.ts";
import type { Launchers } from "./orchestra-launcher-types.ts";
import { type DefaultScope, OUTSIDE_DEFAULT } from "./orchestra-pass.ts";
import { refusable } from "./orchestra-refuse.ts";
import { admit, waiting } from "./orchestra-relaunch-admit.ts";
import { refuseRun } from "./orchestra-relaunch-refuse.ts";
import { runBriefMode } from "./orchestra-run-mode.ts";
import { type Run, writeRuns } from "./orchestra-runs.ts";
import { beginRun } from "./orchestra-start.ts";
import { type Take, TAKE_UNCONFIRMED } from "./orchestra-take.ts";
import { LAUNCH_TRIES, TAKE_MS, unlaunched } from "./orchestra-unlaunched.ts";

/** What a fresh raise is judged by, handed to the repeat (orchestra-lead.ts). */
export interface RelaunchGates {
  ls: Launchers;
  role: (row: Record<string, unknown>) => Promise<string | null>;
  /** rN of a graph's name (orchestra-names.ts). */
  short: (name: string) => Promise<string | null>;
  take: Take;
  /** The graphs this tact leads: a row of another one only waits for its term. */
  led: readonly string[];
  /** What the present consent raises: a launch that never began is a new agent. */
  scope: DefaultScope;
}

/** Nothing said of the admission: something did not answer this time. It counts as a failure. */
const unanswered = (code: string): boolean =>
  code.endsWith("_unreadable") ||
  [
    "bb_missing",
    "bb_unavailable",
    "bb_host_unknown",
    "checkout_cover_unresolved",
    "dsh_missing",
    "pi_missing",
    "claude_missing",
    "codex_missing",
    "agy_missing",
    "orca_missing",
    "orca_schema_unverified",
    TAKE_UNCONFIRMED,
  ].includes(code);

/** A repeat outside bb as it went: past its last try the row is refused, begun — its failures go. */
async function settled(
  authDir: string,
  runs: Record<string, Run>,
  key: string,
  said: string,
): Promise<string> {
  const r = runs[key];
  if (r.state === "preparing" && r.relaunch && r.relaunch.fails >= LAUNCH_TRIES)
    return refuseRun(authDir, runs, key, r.why ?? "launch_failed");
  if (r.state !== "preparing") delete r.relaunch;
  return said;
}

async function relaunch(
  authDir: string,
  runs: Record<string, Run>,
  key: string,
  past: NonNullable<Run["relaunch"]>,
  g: RelaunchGates,
  seen: BbSeen,
  gone?: { gone: boolean },
): Promise<string> {
  const r = runs[key];
  // The thread first, by the bb that was asked for it: it exists whatever is admitted now.
  const isBb = past.provider !== undefined && past.project !== undefined;
  const br = isBb ? await bbReady({ bin: past.bin }) : null;
  const made = br ? ("code" in br ? br : await madeThread(br.bin, r)) : { id: undefined };
  if ("id" in made && made.id) {
    const at = new Date().toISOString();
    const { bin } = past;
    const provider = past.provider ?? "",
      project = past.project ?? "";
    r.bb = { provider, project, ...(bin ? { bin } : {}), thread: made.id, dispatched_at: at };
    r.at = at;
    r.state = "launched";
    delete r.why;
    delete r.relaunch;
    delete r.launch_unclear;
    writeRuns(authDir, runs);
    return "launched (bb_thread_found)";
  }
  if ("id" in made) {
    delete past.unsure; // bb's whole list says there is no thread
    delete r.launch_unclear;
  } else if (past.unsure || (isBb && made.code === "bb_threads_unreadable")) {
    r.launch_unclear = true;
  }
  writeRuns(authDir, runs);
  const last = r.why && refusable(r.why) ? r.why : isBb ? "bb_spawn_failed" : "launch_failed";
  if (past.fails >= LAUNCH_TRIES || Date.now() - Date.parse(past.taken) > TAKE_MS) {
    if (!past.unsure && !("code" in made && made.code === "bb_threads_unreadable"))
      return refuseRun(authDir, runs, key, last);
    r.state = "ambiguity";
    r.launch_unclear = true;
    writeRuns(authDir, runs);
    return `${last}, bb_threads_unreadable`;
  }
  if (!g.led.includes(r.realm)) return "outside_boundary";
  const got = await admit(
    authDir,
    runs,
    key,
    g,
    seen,
    isBb && "code" in made && made.code === "bb_threads_unreadable",
  );
  if ("own" in got) {
    if ("code" in made) return unlaunched(authDir, runs, key, made.code);
    if (limitedUntil(authDir, r.harness, r.model)) return refuseRun(authDir, runs, key, RATE_LIMIT);
    r.at = new Date().toISOString();
    r.permission = got.pass.permission;
    if (past.untaken) {
      const { own, pass, project, source } = got;
      const run = { ...r, worktree: source };
      delete run.why;
      const said = await beginRun(
        authDir,
        pass,
        runs,
        key,
        run,
        own,
        source,
        g.short,
        gone,
        g.take,
        project,
      );
      return own.harnesses[r.harness].bb ? said : settled(authDir, runs, key, said);
    }
    // The admission has just found the tree by the row on disk; the launch looks at it again.
    writeRuns(authDir, runs);
    const spec = got.own.harnesses[r.harness].bb;
    if (isBb && spec) {
      const narrow = runBriefMode(r, authDir);
      return launchBb(authDir, got.pass, runs, key, got.own, spec, got.project ?? "", narrow);
    }
    const outcome = await launchAdmitted(authDir, got.pass, runs, key, got.own, gone);
    return settled(authDir, runs, key, outcome);
  }
  // The person's root may come back within the take's term.
  if (got.code === "limit_reached" || got.code === OUTSIDE_DEFAULT) return got.code;
  // A thread that may exist keeps the row until the list is read: no refusal over a live agent.
  if (isBb && "code" in made && made.code === "bb_threads_unreadable")
    return unlaunched(authDir, runs, key, made.code);
  if (past.unsure && "code" in made) return unlaunched(authDir, runs, key, made.code);
  // Not a failure of this launch: it waits, at most until its take's term.
  if (got.code === "launch_unclear") return got.code;
  if (unanswered(got.code)) {
    const result = unlaunched(authDir, runs, key, got.code);
    if (!isBb && r.relaunch && r.relaunch.fails >= LAUNCH_TRIES)
      return refuseRun(authDir, runs, key, got.code);
    return result;
  }
  const said = await refuseRun(authDir, runs, key, got.code);
  return got.hint ? `${said} — ${got.hint}` : said;
}

/** The tact's turn of the launches that failed after their take, before any new call. `unread` —
 * the graphs of the boundary this tact could not read: their rows are left as they lie. */
export async function relaunchRuns(
  authDir: string,
  runs: Record<string, Run>,
  g: RelaunchGates,
  unread: ReadonlySet<string>,
  gone?: { gone: boolean },
): Promise<string[]> {
  const said: string[] = [];
  const seen: BbSeen = {};
  for (const [key, r] of Object.entries(runs)) {
    if (!waiting(r) || !r.relaunch || unread.has(r.realm)) continue;
    // Switched off while the tact goes: the row waits for the switch or its term.
    if (gone?.gone || !readOrchestraFlag(authDir)?.on || !orchestraAdmitted(authDir)) break;
    const what = await relaunch(authDir, runs, key, r.relaunch, g, seen, gone);
    said.push(words(ORCHESTRA).leadRow(r.realm, r.room, r.invite, what));
  }
  return said;
}
