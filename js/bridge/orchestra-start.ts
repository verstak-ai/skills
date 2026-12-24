// The adapters consume the same admitted row and tree; only explicit exec selects the Orca
// exec path, and the harness dsh or a headless one the bridge's own process (#10777, #12904).
import { bbTitle } from "./orchestra-bb-title.ts";
import { BRIEF_MAX, launchAdmitted, launchPrompt } from "./orchestra-launch-admitted.ts";
import type { Launcher } from "./orchestra-launchers.ts";
import type { LaunchPass } from "./orchestra-pass.ts";
import { coverRefusal, homeOf } from "./orchestra-raise-gates.ts";
import { runBriefMode } from "./orchestra-run-mode.ts";
import { type Run, writeRuns } from "./orchestra-runs.ts";
import { type Take } from "./orchestra-take.ts";
import { prepareTree } from "./orchestra-tree.ts";
import { unlaunched } from "./orchestra-unlaunched.ts";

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
  // Nothing is taken that would not be raised.
  const withheld = pass.withheld();
  if (withheld) return withheld;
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
  if (uncovered) {
    run.state = "ambiguity";
    run.why = uncovered;
    writeRuns(authDir, runs);
    return run.why;
  }
  if (gone?.gone) {
    const by = bb
      ? { provider: bb.provider, project: bbProject ?? "", ...(bb.bin ? { bin: bb.bin } : {}) }
      : undefined;
    return unlaunched(authDir, runs, key, "caller_gone_before_launch", by, false);
  }
  return launchAdmitted(authDir, pass, runs, key, own, gone, bbProject);
}
