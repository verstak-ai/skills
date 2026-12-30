// The process of one headless run (graph @nks/nks-dev, node #12904): the harness started by the
// bridge's own launch (orchestra-own-launch.ts) in the run's tree, with a session id of ours —
// a fresh uuid at the first launch, the slept session's at a continuation. Each launch carries a
// mark of its own as the token after the harness's marker flag: with pid and birth time (#12752)
// it proves the pid ours — the session id does not, a person resumes the same session by it.
import { randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";

import { launchEnvelope } from "../shared/spawned-for.ts";
import type { DshSpec } from "./orchestra-dsh.ts";
import { ownFiles, sharedGitDir } from "./orchestra-dsh.ts";
import { launchDsh } from "./orchestra-dsh-run.ts";
import { HEADLESS, headlessReady } from "./orchestra-headless.ts";
import { bridgeEnv, servedServer } from "./orchestra-headless-bridge.ts";
import type { HeadlessSpec } from "./orchestra-headless-types.ts";
import { inMode } from "./orchestra-modes.ts";
import { launchOwn } from "./orchestra-own-launch.ts";
import type { LaunchPass } from "./orchestra-pass.ts";
import type { Run } from "./orchestra-runs.ts";

function launchHeadless(
  authDir: string,
  pass: LaunchPass,
  runs: Record<string, Run>,
  key: string,
  spec: HeadlessSpec,
  brief: string,
): Promise<string> {
  const kind = HEADLESS[spec.harness];
  return launchOwn(authDir, pass, runs, key, spec.harness, (run, slept) => {
    const ready = headlessReady(spec);
    if ("code" in ready) return ready;
    if (!kind.model(run.model)) return { code: `${spec.harness}_model_invalid` };
    if (!run.tree) return { code: "tree_unverified" };
    // The bridge's server is the daemon's, named outright: unknown — no launch, never a default.
    const server = servedServer();
    if (!server) return { code: "headless_server_unknown" };
    const bridge = bridgeEnv({
      authDir,
      server,
      pair: JSON.stringify(launchEnvelope(run.realm, run.room, run.pair ?? run.invite)),
    });
    const files = ownFiles(authDir, spec.harness, run.tree.operation);
    mkdirSync(files.dir, { recursive: true, mode: 0o700 });
    // A harness that takes no id at its start names it in its first event (Codex, agy).
    const session = slept ?? (kind.presetSession ? randomUUID() : undefined);
    const mark = kind.mark(`orchestra-${randomUUID()}`, files.dir);
    return {
      bin: ready.bin,
      argv: kind.argv({
        spec,
        found: ready.found,
        model: run.model,
        brief,
        session,
        resume: !!slept,
        mark,
        gitDir: sharedGitDir(run.tree.commonDir),
        temporary: !!run.tree.temporary,
        bridge,
      }),
      events: files.events,
      stderr: files.stderr,
      // A bridge the harness raises from its environment (pi's extension, agy's global entry)
      // joins this daemon and its server by it, never the home's or the default.
      env: bridge,
      mark,
      ...(session ? { assigned: session } : {}),
    };
  });
}

/** The bridge's own launch of the offer's harness: dsh's, or a headless one's — in the permission
 * mode of its pass, whatever the offer names. */
export function launchBridged(
  authDir: string,
  pass: LaunchPass,
  runs: Record<string, Run>,
  key: string,
  offer: DshSpec | HeadlessSpec,
  brief: string,
): Promise<string> {
  const spec = inMode(offer, pass.mode);
  runs[key].permission = pass.permission;
  return "harness" in spec
    ? launchHeadless(authDir, pass, runs, key, spec, brief)
    : launchDsh(authDir, pass, runs, key, spec, brief);
}
