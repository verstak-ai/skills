// The command a dry tact says it would run, per adapter (#8202, #9969, #10777, #12904).
import { type OrchestraWords, SPAWNED_FOR_ENV } from "../delivery/index.ts";
import { type BbPermissionMode, bbSpawnArgv } from "./orchestra-bb.ts";
import { dshArgv } from "./orchestra-dsh.ts";
import { HEADLESS } from "./orchestra-headless.ts";
import { AUTH_DIR_ENV, SERVER_ENV } from "./orchestra-headless-bridge.ts";
import type { Launcher } from "./orchestra-launchers.ts";
import { inMode } from "./orchestra-modes.ts";
import { launchArgv } from "./orchestra-orca.ts";

export function planLine(
  w: OrchestraWords,
  own: Launcher,
  harness: string,
  worktree: string,
  model: string,
  /** The permission mode the launch would be told (orchestra-modes.ts). */
  mode: string | null,
): string {
  const offer = own.harnesses[harness];
  // The dry tact runs no git: the run's shared git-dir is named, as the run passes it (#10777).
  if (offer.dsh)
    return [
      offer.dsh.bin ?? "dsh",
      ...dshArgv(
        offer.dsh.patch ?? "<dsh-profile.yml>",
        `<patch: model ${model}>`,
        w.planBrief(),
        undefined,
        "<shared git-dir of the tree>",
        inMode(offer.dsh, mode),
      ),
      `(cwd ${worktree}, env spawned_for)`,
    ].join(" ");
  if (offer.headless) {
    const spec = inMode(offer.headless, mode);
    const kind = HEADLESS[spec.harness];
    // The dry tact judged the harness ready before this line (orchestra-plan.ts).
    const ready = kind.ready(spec);
    return [
      spec.bin ?? spec.harness,
      ...kind.argv({
        spec,
        found: "found" in ready ? ready.found : {},
        model,
        brief: w.planBrief(),
        session: kind.presetSession ? "<session uuid>" : undefined,
        resume: false,
        mark: kind.mark("<launch mark>", "<run dir>"),
        gitDir: "<shared git-dir of the tree>",
        bridge: {
          [AUTH_DIR_ENV]: "<daemon auth dir>",
          [SERVER_ENV]: "<the daemon's server>",
          [SPAWNED_FOR_ENV]: "<pair>",
        },
      }),
      `(cwd ${worktree}, env spawned_for)`,
    ].join(" ");
  }
  if (offer.bb)
    return [
      offer.bb.bin ?? own.bin ?? "bb",
      ...bbSpawnArgv(
        { ...offer.bb, permission_mode: mode as BbPermissionMode },
        "<bb project>",
        worktree,
        model,
        "<thread title>",
      ),
    ].join(" ");
  if (offer.exec)
    return [
      "orca",
      "terminal",
      "create",
      "--worktree",
      `path:${worktree}`,
      "--command",
      "<runtime-local prepare; API create/prompt; exec opencode --server --session>",
      "(exec_preflight_required)",
    ].join(" ");
  return ["orca", ...launchArgv(harness, worktree, model, w.planBrief())].join(" ");
}
