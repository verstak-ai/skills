// Launch only after the call, checkout and its tree pass the admission gates.
import { type NarrowBriefMode, ORCHESTRA, SPAWN_LINE } from "../delivery/index.ts";
import { words } from "../shared/lang.ts";
import { launchEnvelope } from "../shared/spawned-for.ts";
import { launchExec } from "./exec-launch.ts";
import { launchBb } from "./orchestra-bb-proc.ts";
import { launchBridged } from "./orchestra-headless-run.ts";
import type { Launcher } from "./orchestra-launchers.ts";
import { AUTO_WITHDRAWN } from "./orchestra-modes.ts";
import { launchArgv, orcaLaunch, run as orca } from "./orchestra-orca.ts";
import { bindTerminal } from "./orchestra-orca-bind.ts";
import { orcaSeesTree } from "./orchestra-orca-seen.ts";
import { type LaunchPass, OUTSIDE_DEFAULT } from "./orchestra-pass.ts";
import { homeLine, homeOf } from "./orchestra-raise-gates.ts";
import { orcaLocal } from "./orchestra-reap-absent.ts";
import { refuseRun } from "./orchestra-relaunch-refuse.ts";
import { runBriefMode } from "./orchestra-run-mode.ts";
import { type Run, writeRuns } from "./orchestra-runs.ts";
import { unlaunched } from "./orchestra-unlaunched.ts";

/** Observed on OpenCode 2.2.7 under Orca: a 439-character line was pasted unsent, ~230 were
 * sent (#9966) — the ordinary launch refuses a longer line rather than paste it. */
export const BRIEF_MAX = 220;

/** Orca's codes known to be answered before anything starts (#9966): the path is none of its
 * worktrees, the arguments are refused. Any other — its client's own timeout, a runtime error, a
 * code never seen — leaves the launch unclear: the runtime may have gone on with it. */
const NOT_STARTED = new Set([
  "launch_refused_selector_not_found",
  "launch_refused_invalid_argument",
]);

export function launchPrompt(run: Run, own: Launcher, narrow?: NarrowBriefMode): string {
  const home = !!homeOf(own, run.realm, run.karta);
  const pair = {
    ...launchEnvelope(run.realm, run.room, run.pair ?? run.invite),
    ...(home ? { karta: run.karta } : {}),
  };
  return (
    `${SPAWN_LINE} ${JSON.stringify(pair)} ` +
    words(ORCHESTRA).brief(run.realm, run.karta, `№${run.room}`, run.invite, narrow)
  );
}

export async function launchAdmitted(
  authDir: string,
  pass: LaunchPass,
  runs: Record<string, Run>,
  key: string,
  own: Launcher,
  gone?: { gone: boolean },
  bbProject?: string,
): Promise<string> {
  const run = runs[key];
  const { exec, dsh, headless, bb } = own.harnesses[run.harness];
  const bridged = dsh ?? headless;
  const narrow = runBriefMode(run, authDir);
  const prompt = launchPrompt(run, own, narrow);
  if (!exec && !bridged && !bb && prompt.length > BRIEF_MAX) {
    delete run.relaunch;
    return refuseRun(authDir, runs, key, "brief_too_long");
  }
  if (bb) return launchBb(authDir, pass, runs, key, own, bb, bbProject ?? "", narrow);
  if (bridged)
    return launchBridged(
      authDir,
      pass,
      runs,
      key,
      bridged,
      homeLine(own, run) + words(ORCHESTRA).dshBrief(run.realm, run.karta, `№${run.room}`, narrow),
    );
  // A retry can precede the first registration. Orca 1.4.312 reuses the folder by path.
  if (run.tree?.temporary) {
    const registered = await orca(
      ["repo", "add", "--kind", "folder", "--path", run.worktree, "--json"],
      10_000,
    );
    if (registered.code !== 0) return refuseRun(authDir, runs, key, "orca_folder_unavailable");
  }
  if (exec) {
    let outcome: string;
    try {
      outcome = await launchExec(authDir, pass, runs, key, own.host, exec, prompt, undefined, gone);
    } catch {
      outcome = "exec_preflight_or_prepare_failed";
      if (run.exec) {
        run.state = "ambiguity";
        writeRuns(authDir, runs);
      }
    }
    if (outcome === OUTSIDE_DEFAULT || outcome === AUTO_WITHDRAWN)
      return unlaunched(authDir, runs, key, outcome, undefined, false);
    if (!run.exec || run.state === "refused") {
      if (!run.exec && run.tree?.temporary) return refuseRun(authDir, runs, key, outcome);
      // Failed preflight cannot certify ownership of the tree for removal.
      run.state = "refused";
      run.why = outcome;
      writeRuns(authDir, runs);
      return outcome;
    }
    if (run.state === "ambiguity") {
      run.launch_unclear = true;
      run.why ??= outcome;
      writeRuns(authDir, runs);
    }
    return outcome;
  }
  writeRuns(authDir, runs);
  const unseen = await orcaSeesTree(run.worktree);
  if (unseen || gone?.gone) {
    const why = gone?.gone ? "caller_gone_before_launch" : (unseen ?? "orca_tree_unseen");
    return unlaunched(authDir, runs, key, why, undefined, why !== "caller_gone_before_launch");
  }
  // Whether this very call could reach only the local Orca — its terminal is asked about there.
  const local = orcaLocal();
  const got = await orcaLaunch(launchArgv(run.harness, run.worktree, run.model, prompt), pass);
  if (got.outcome === "withheld")
    return unlaunched(authDir, runs, key, got.why ?? OUTSIDE_DEFAULT, undefined, false);
  if (got.outcome === "failed" && got.why && NOT_STARTED.has(got.why) && !got.handle) {
    delete run.relaunch;
    return refuseRun(authDir, runs, key, got.why);
  }
  if (got.handle) run.terminal = got.handle;
  if (got.handle && local) run.orca_local = true;
  if (got.runtime) run.runtime = got.runtime;
  if (got.prompt) run.prompt = got.prompt;
  if (got.receipt) run.receipt = got.receipt;
  run.state = got.outcome === "ok" ? "launched" : "ambiguity";
  if (got.outcome === "failed") {
    run.why = got.why;
  } else if (got.why) run.why = got.why;
  await bindTerminal(run, got.handle, got.runtime);
  if (!run.tree?.incarnation) run.state = "ambiguity";
  if (run.state === "ambiguity") run.launch_unclear = true;
  writeRuns(authDir, runs);
  if (run.state === "ambiguity") return run.why ?? "launch_unverified";
  return got.outcome === "failed"
    ? (got.why ?? "launch_failed")
    : `launched${got.why ? ` (${got.why})` : ""}`;
}
