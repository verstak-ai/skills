// Re-admit a taken call against this tact's launcher, role, checkout and tree.
import { realpathSync } from "node:fs";

import { execRuntime } from "./exec-launch.ts";
import { execHost } from "./exec-preflight.ts";
import { autoPermitted } from "./orchestra-auto.ts";
import { bbGate, type BbSeen } from "./orchestra-bb-gate.ts";
import { dshCheckout } from "./orchestra-dsh-gate.ts";
import type { Launcher } from "./orchestra-launcher-types.ts";
import { orcaCheckouts, orcaReady } from "./orchestra-orca.ts";
import { type LaunchPass, passNew } from "./orchestra-pass.ts";
import { checkoutFor, coverRefusal, homeOf } from "./orchestra-raise-gates.ts";
import type { RelaunchGates } from "./orchestra-relaunch.ts";
import { resolveStored } from "./orchestra-resolve.ts";
import type { Run } from "./orchestra-runs.ts";
import { readyTree } from "./orchestra-tree-check.ts";
import { sameTreePath, treePath } from "./orchestra-tree-path.ts";
import { unclearLaunch, unresolvedLaunch } from "./orchestra-unclear.ts";

export const waiting = (r: Run): boolean =>
  r.state === "preparing" && !!r.relaunch && !r.bb && !r.dsh && !r.terminal && !r.exec;

export async function admit(
  authDir: string,
  runs: Record<string, Run>,
  key: string,
  g: RelaunchGates,
  seen: BbSeen,
  noTake = false,
): Promise<
  | { own: Launcher; pass: LaunchPass; project?: string; source: string }
  | { code: string; hint?: string }
> {
  const r = runs[key];
  // Its first launch never began: a new agent by the consent as it is now (#14646).
  const may = passNew({ ...r }, g.ls, g.scope, () => autoPermitted(authDir));
  if ("code" in may) return may;
  const { pass } = may;
  const roleWhy = await g.role({ ...r });
  if (roleWhy) return { code: roleWhy };
  const running = Object.fromEntries(
    Object.entries(runs).filter(
      ([other, x]) => other !== key && (!waiting(x) || unresolvedLaunch(x)),
    ),
  );
  const resolved = resolveStored(key, r, g.ls, running);
  if ("code" in resolved)
    return resolved.code.endsWith("_elsewhere") ? { code: "launcher_host_moved" } : resolved;
  // Another launch of the role in this case may have started: this one waits for its outcome.
  if (unclearLaunch({ ...r }, running)) return { code: "launch_unclear" };
  const { own } = resolved;
  const offer = own.harnesses[r.harness];
  const wasBb = r.relaunch?.provider !== undefined && r.relaunch?.project !== undefined;
  const untaken = !!r.relaunch?.untaken;
  if (!untaken && wasBb !== !!offer.bb) return { code: "harness_not_offered" };
  const home = !!homeOf(own, r.realm, r.karta);
  let worktree: string;
  let project: string | undefined;
  if (offer.bb) {
    const gate = await bbGate(own, offer.bb, { ...r }, g.short, seen);
    if ("code" in gate) return gate;
    worktree = gate.worktree;
    project = gate.project;
  } else if (offer.dsh || offer.headless) {
    const spec = offer.dsh ?? offer.headless;
    if (!spec) return { code: "harness_not_offered" };
    const gate = await dshCheckout(own, spec, { ...r }, g.short);
    if ("code" in gate) return gate;
    worktree = gate.worktree;
  } else {
    const ready = await orcaReady();
    if (ready) return { code: ready };
    if (offer.exec && !execHost(own.host)) return { code: "exec_host_unverified" };
    if (offer.exec && !(await execRuntime())) return { code: "exec_runtime_unverified" };
    if ((r.tree?.temporary || (untaken && !r.repository)) && !home) worktree = "";
    else {
      const checkouts = await orcaCheckouts();
      if (typeof checkouts === "string") return { code: checkouts };
      const got = checkoutFor(own, r.repository, checkouts, homeOf(own, r.realm, r.karta));
      if (typeof got !== "string") return got;
      worktree = got;
    }
  }
  // Nothing was laid for it: the take and the tree are the repeat's own (beginRun).
  if (untaken) return { own, pass, project, source: worktree };
  const source = worktree ? treePath(realpathSync.native(worktree)) : "";
  if (!r.tree || (r.tree.temporary ? !!source : !source || !sameTreePath(r.tree.source, source)))
    return { code: "checkout_changed" };
  if (!(await readyTree(authDir, key, r, source))) return { code: "tree_identity_unverified" };
  const uncovered = await coverRefusal(r.worktree, r.realm, r.karta, g.short, home);
  if (uncovered) return { code: uncovered };
  if (noTake) return { own, pass, project, source };
  const notOurs = await g.take(r.realm, r.room, r.invite);
  if (notOurs) return { code: notOurs };
  return { own, pass, project, source };
}
