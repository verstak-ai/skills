// The start of a process the bridge raises itself (graph @nks/nks-dev, nodes #10777, #12904):
// detached in the run's tree, its output into the run's private files, the call's pair in the
// spawned-for environment variable and no raising consent. It and its exit are recorded by its
// pair (pid, birth) — by its run while the birth is not read (orchestra-own-proof.ts). Nothing
// here throws: a file not opened or a spawn refused is no start, and no descriptor stays open.
import type { ChildProcess } from "node:child_process";
import { closeSync, openSync } from "node:fs";

import { envName, SPAWNED_FOR_ENV } from "../delivery/index.ts";
import { launchEnvelope } from "../shared/spawned-for.ts";
import { bear, type Withheld } from "./orchestra-birth.ts";
import { children, exits, type OwnChild, ownKey } from "./orchestra-own-proof.ts";
import type { LaunchPass } from "./orchestra-pass.ts";
import { readBirth } from "./orchestra-proc-tree.ts";
import type { Run } from "./orchestra-runs.ts";

/** The started process: its pid and birth (null — not read); null — it did not start; withheld —
 * the pass did not let it be born. */
export async function spawnOwn(
  pass: LaunchPass,
  run: Run,
  got: {
    bin: string;
    argv: string[];
    events: string;
    stderr: string;
    env?: Record<string, string>;
  },
): Promise<{ pid: number; born: string | null } | Withheld | null> {
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    ...got.env,
    [SPAWNED_FOR_ENV]: JSON.stringify(launchEnvelope(run.realm, run.room, run.pair ?? run.invite)),
  };
  // The raised agent's bridge gets neither the raising consent nor the permission.
  delete env[envName("ORCHESTRA")];
  delete env[envName("ORCHESTRA_AUTO")];
  const fds: number[] = [];
  let child: ChildProcess | Withheld;
  try {
    fds.push(openSync(got.events, "a", 0o600));
    fds.push(openSync(got.stderr, "a", 0o600));
    child = bear(pass, got.bin, got.argv, {
      cwd: run.worktree,
      env,
      detached: true,
      stdio: ["ignore", fds[0], fds[1]],
    });
  } catch {
    return null;
  } finally {
    for (const fd of fds) closeSync(fd);
  }
  if ("withheld" in child) return child;
  const started = await new Promise<number | null>((resolve) => {
    child.once("spawn", () => resolve(child.pid ?? null));
    child.once("error", () => resolve(null));
  });
  if (!started) return null;
  // The child is known by its pair (R1); until its birth is read, by its run. An exit seen before
  // under the run's key named an earlier child of the same run on this pid: not this one's.
  const own: OwnChild = { born: null, events: got.events };
  exits.delete(ownKey(started, null, got.events));
  children.set(started, own);
  child.once("exit", (code, signal) => {
    if (children.get(started) === own) children.delete(started);
    exits.set(ownKey(started, own.born, own.events), code !== null ? String(code) : `${signal}`);
  });
  child.unref();
  // Read while the child is unreaped, the birth is the child's: its pid names no one else until
  // Node reaps it, and the reap emits `exit` before this reading resolves — so an exit seen by
  // then leaves the birth unread rather than another process's.
  const b = await readBirth(started);
  if ("born" in b && children.get(started) === own) own.born = b.born;
  return { pid: started, born: own.born };
}
