// The dsh process of one run (graph @nks/nks-dev, node #10777): `dsh headless --json` with the
// profile patch and the run's model overlay, started by the bridge's own launch
// (orchestra-own-launch.ts). The session id is the first `session` event's; the end is `final`
// and the exit (orchestra-dsh-proc.ts).
import {
  dshArgv,
  dshFiles,
  dshReady,
  type DshSpec,
  modelPatch,
  sharedGitDir,
  writeModelPatch,
} from "./orchestra-dsh.ts";
import { launchOwn } from "./orchestra-own-launch.ts";
import type { LaunchPass } from "./orchestra-pass.ts";
import type { Run } from "./orchestra-runs.ts";

export { dshTerminate, observeDsh } from "./orchestra-dsh-proc.ts";

export function launchDsh(
  authDir: string,
  pass: LaunchPass,
  runs: Record<string, Run>,
  key: string,
  spec: DshSpec,
  brief: string,
): Promise<string> {
  return launchOwn(authDir, pass, runs, key, "dsh", (run, session) => {
    const ready = dshReady(spec);
    if ("code" in ready) return ready;
    const model = modelPatch(run.model);
    if (!model || !run.tree) return { code: model ? "tree_unverified" : "dsh_model_invalid" };
    const files = dshFiles(authDir, run.tree.operation);
    writeModelPatch(files.model, files.dir, model);
    return {
      bin: ready.bin,
      argv: dshArgv(
        ready.patch,
        files.model,
        brief,
        session,
        sharedGitDir(run.tree.commonDir),
        spec,
      ),
      events: files.events,
      stderr: files.stderr,
      model: files.model,
    };
  });
}
