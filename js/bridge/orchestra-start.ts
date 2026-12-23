// The adapters consume the same admitted row and tree; only explicit exec selects the Orca
// exec path, and the harness dsh or a headless one the bridge's own process (#10777, #12904).
import { type NarrowBriefMode, ORCHESTRA, SPAWN_LINE } from "../delivery/index.ts";
import { devOracleCapabilities } from "../shared/dev-oracle.ts";
import { words } from "../shared/lang.ts";
import { narrowBriefMode } from "../shared/mediator-lifecycle.ts";
import { launchExec } from "./exec-launch.ts";
import { launchBb } from "./orchestra-bb-proc.ts";
import { bbTitle } from "./orchestra-bb-title.ts";
import { launchBridged } from "./orchestra-headless-run.ts";
import type { Launcher } from "./orchestra-launchers.ts";
import { launchArgv, orcaLaunch } from "./orchestra-orca.ts";
import { bindTerminal } from "./orchestra-orca-bind.ts";
import { orcaSeesTree } from "./orchestra-orca-seen.ts";
import { coverRefusal, homeLine, homeOf } from "./orchestra-raise-gates.ts";
import { orcaLocal } from "./orchestra-reap-absent.ts";
import { type Run, writeRuns } from "./orchestra-runs.ts";
import { type Take } from "./orchestra-take.ts";
import { prepareTree } from "./orchestra-tree.ts";
import { dropUnlaunched } from "./orchestra-tree-drop.ts";

/** Observed on OpenCode 2.2.7 under Orca: a 439-character line was pasted unsent, ~230 were
 * sent (#9966) — the ordinary launch refuses a longer line rather than paste it. */
export const BRIEF_MAX = 220;

export async function startRun(
  authDir: string,
  row: Record<string, unknown>,
  own: Launcher,
  repository: string,
  worktree: string,
  runs: Record<string, Run>,
  key: string,
  canon: (name: string) => Promise<string | null>,
  gone?: { gone: boolean },
  take?: Take,
  bbProject?: string,
): Promise<string> {
  const run: Run = {
    realm: String(row.realm),
    ...(typeof row.author === "string" ? { author: row.author } : {}),
    ...(typeof row.author_user_id === "string" ? { author_user_id: row.author_user_id } : {}),
    room: String(row.room),
    invite: Number(row.invite),
    karta: Number(row.karta),
    launcher: own.launcher,
    harness: String(row.harness).trim(),
    model: String(row.model).trim(),
    repository,
    worktree,
    ...(own.harnesses[String(row.harness).trim()].bb
      ? {
          bb_title: bbTitle(row),
          ...(typeof row.bb_parent === "string" ? { bb_parent: row.bb_parent } : {}),
        }
      : {}),
    state: "preparing",
    at: new Date().toISOString(),
  };
  // One line (#9969 v12): the pair opens the line and the brief follows through a space — a
  // multi-line or long --prompt the terminal turns into a paste that is never sent (#9966 v18).
  // A role raised in its home by the description names itself: the seat takes it, not the
  // cover's role (#10598).
  const home = !!homeOf(own, run.realm, run.karta);
  const pair = { invite: run.invite, room: run.room, ...(home ? { karta: run.karta } : {}) };
  const promptFor = (narrow?: NarrowBriefMode) =>
    `${SPAWN_LINE} ${JSON.stringify(pair)} ` +
    words(ORCHESTRA).brief(run.realm, run.karta, run.room, run.invite, narrow);
  const prePrompt = promptFor(narrowBriefMode(devOracleCapabilities(run.worktree, authDir)));
  const { exec, dsh, headless, bb } = own.harnesses[run.harness];
  const bridged = dsh ?? headless;
  if (!exec && !bridged && !bb && prePrompt.length > BRIEF_MAX) return "brief_too_long";
  // The call is taken before its tree and launch (#12742): not ours — the row stays refused
  // with the api's code, no tree; an api without the door — launched as before.
  const notOurs = (await take?.(run.realm, run.room, run.invite)) ?? null;
  if (notOurs) {
    runs[key] = { ...run, state: "refused", why: notOurs };
    writeRuns(authDir, runs);
    return notOurs;
  }
  runs[key] = run;
  let treeWhy: string | null;
  try {
    treeWhy = await prepareTree(authDir, runs, key, worktree);
  } catch {
    treeWhy = "tree_prepare_unverified";
  }
  if (treeWhy) {
    if (!run.tree) delete runs[key];
    else {
      run.state = "ambiguity";
      run.why = treeWhy;
      writeRuns(authDir, runs);
    }
    return treeWhy;
  }
  const uncovered = await coverRefusal(run.worktree, run.realm, run.karta, canon, home);
  if (uncovered || gone?.gone) {
    run.state = "ambiguity";
    run.why = uncovered ?? "caller_gone_before_launch";
    writeRuns(authDir, runs);
    return run.why;
  }
  const narrow = narrowBriefMode(devOracleCapabilities(run.worktree, authDir));
  const prompt = promptFor(narrow);
  if (!exec && !bridged && !bb && prompt.length > BRIEF_MAX) return "brief_too_long";
  if (bb) return launchBb(authDir, runs, key, own, bb, bbProject ?? "", narrow);
  // The pair rides the environment; the brief names the role and the case (#10777); a role
  // raised in its home opens the task with the pair and the role (#11076).
  if (bridged)
    return launchBridged(
      authDir,
      runs,
      key,
      bridged,
      homeLine(own, run) + words(ORCHESTRA).dshBrief(run.realm, run.karta, run.room, narrow),
    );
  if (exec) {
    let outcome: string;
    try {
      outcome = await launchExec(authDir, runs, key, own.host, exec, prompt, undefined, gone);
    } catch {
      outcome = "exec_preflight_or_prepare_failed";
      if (run.exec) {
        run.state = "ambiguity";
        writeRuns(authDir, runs);
      }
    }
    if (!run.exec) {
      run.state = "ambiguity";
      run.why = outcome;
      writeRuns(authDir, runs);
    }
    return outcome;
  }
  writeRuns(authDir, runs);
  const unseen = await orcaSeesTree(run.worktree);
  if (unseen || gone?.gone) {
    const why = unseen ?? "caller_gone_before_launch";
    // Nothing was launched: the tree and the row go, and a later tact raises the call again.
    const kept = await dropUnlaunched(authDir, runs, key);
    if (!kept) return `${why}, retry`;
    run.state = "ambiguity";
    run.why = kept;
    writeRuns(authDir, runs);
    return `${why}, ${kept}`;
  }
  // Whether this very call could reach only the local Orca — its terminal is asked about there.
  const local = orcaLocal();
  const got = await orcaLaunch(launchArgv(run.harness, run.worktree, run.model, prompt));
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
  writeRuns(authDir, runs);
  if (run.state === "ambiguity") return run.why ?? "launch_unverified";
  return got.outcome === "failed"
    ? (got.why ?? "launch_failed")
    : `launched${got.why ? ` (${got.why})` : ""}`;
}
