// The adapters consume the same admitted row and tree; only explicit exec selects the Orca
// exec path, and the harness dsh or a headless one the bridge's own process (#10777, #12904).
import { bbTitle } from "./orchestra-bb-title.ts";
import { BRIEF_MAX, launchAdmitted, launchPrompt } from "./orchestra-launch-admitted.ts";
import type { Launcher } from "./orchestra-launchers.ts";
import type { LaunchPass } from "./orchestra-pass.ts";
import { coverRefusal, homeOf } from "./orchestra-raise-gates.ts";
import { refuseRun } from "./orchestra-relaunch-refuse.ts";
import { runBriefMode } from "./orchestra-run-mode.ts";
import type { Run } from "./orchestra-runs.ts";
import { type Take, TAKE_UNCONFIRMED } from "./orchestra-take.ts";
import { prepareTemporary } from "./orchestra-temporary.ts";
import { prepareTree } from "./orchestra-tree.ts";
import { LAUNCH_TRIES, unlaunched } from "./orchestra-unlaunched.ts";

export { BRIEF_MAX } from "./orchestra-launch-admitted.ts";

export async function startRun(
  authDir: string,
  pass: LaunchPass,
  row: Record<string, unknown>,
  own: Launcher,
  repository: string,
  worktree: string,
  runs: Record<string, Run>,
  key: string,
  short: (name: string) => Promise<string | null>,
  gone?: { gone: boolean },
  take?: Take,
  bbProject?: string,
): Promise<string> {
  const run: Run = {
    realm: String(row.realm),
    ...(typeof row.author === "string" ? { author: row.author } : {}),
    ...(typeof row.author_user_seq === "number" ? { author_user_seq: row.author_user_seq } : {}),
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
          ...(row.bb_capabilities === "oracle,collab"
            ? { bb_capabilities: row.bb_capabilities }
            : {}),
          ...(typeof row.bb_parent === "string" ? { bb_parent: row.bb_parent } : {}),
        }
      : {}),
    // Laid with the row: its tree is admitted only by a row that lies on disk exactly so (readyTree).
    permission: pass.permission,
    state: "preparing",
    at: new Date().toISOString(),
  };
  // One line (#9969 v12): the pair opens the line and the brief follows through a space — a
  // multi-line or long --prompt the terminal turns into a paste that is never sent (#9966 v18).
  // A role raised in its home by the description names itself: the seat takes it, not the
  // cover's role (#10598).
  const home = !!homeOf(own, run.realm, run.karta);
  const prePrompt = launchPrompt(run, own, runBriefMode(run, authDir));
  const { exec, dsh, headless, bb } = own.harnesses[run.harness];
  const bridged = dsh ?? headless;
  if (!exec && !bridged && !bb && prePrompt.length > BRIEF_MAX) return "brief_too_long";
  return beginRun(authDir, pass, runs, key, run, own, worktree, short, gone, take, bbProject);
}

/** The take, then the tree, then the launch: a call's first try, and its repeat when the take
 * was not confirmed (orchestra-relaunch.ts) — nothing was laid for it before. */
export async function beginRun(
  authDir: string,
  pass: LaunchPass,
  runs: Record<string, Run>,
  key: string,
  run: Run,
  own: Launcher,
  worktree: string,
  short: (name: string) => Promise<string | null>,
  gone?: { gone: boolean },
  take?: Take,
  bbProject?: string,
): Promise<string> {
  const home = !!homeOf(own, run.realm, run.karta);
  const { bb } = own.harnesses[run.harness];
  // Nothing is taken that would not be raised.
  const withheld = pass.withheld();
  if (withheld) return withheld;
  // The call is taken before its tree and launch (#12742): not ours — the row stays refused
  // with the api's code, no tree. A take not confirmed launches nothing either (#15405), but
  // decides nothing: the row takes again on the next tacts, within the bound of a launch that
  // never began (#14522).
  const notOurs = (await take?.(run.realm, run.room, run.invite)) ?? null;
  runs[key] = run;
  if (notOurs === TAKE_UNCONFIRMED) {
    run.relaunch ??= { fails: 0, taken: run.at, untaken: true };
    const said = unlaunched(authDir, runs, key, notOurs);
    return run.relaunch.fails < LAUNCH_TRIES ? said : refuseRun(authDir, runs, key, notOurs);
  }
  if (notOurs) return refuseRun(authDir, runs, key, notOurs);
  if (run.relaunch) delete run.relaunch.untaken;
  let treeWhy: string | null;
  try {
    treeWhy =
      !home && !run.repository
        ? prepareTemporary(authDir, runs, key)
        : await prepareTree(authDir, runs, key, worktree);
  } catch {
    treeWhy = "tree_prepare_unverified";
  }
  if (treeWhy) {
    // A repeat's row stays to tell its case: the queue may not carry the call any more.
    if (!run.tree && !run.relaunch) delete runs[key];
    else return refuseRun(authDir, runs, key, treeWhy);
    return treeWhy;
  }
  const uncovered = await coverRefusal(run.worktree, run.realm, run.karta, short, home);
  if (uncovered) return refuseRun(authDir, runs, key, uncovered);
  if (gone?.gone) {
    const by = bb
      ? { provider: bb.provider, project: bbProject ?? "", ...(bb.bin ? { bin: bb.bin } : {}) }
      : undefined;
    return unlaunched(authDir, runs, key, "caller_gone_before_launch", by, false);
  }
  return launchAdmitted(authDir, pass, runs, key, own, gone, bbProject);
}
