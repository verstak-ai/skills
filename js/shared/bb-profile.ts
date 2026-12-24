// The narrow profile a bb launch was called with, as its harness's half finds it (graph
// @nks/nks-dev, nodes #14720, #13431). bb hands a thread no environment of ours, so the
// registry carries the choice: the daemon persists run.bb before the spawn, the thread id
// comes after it — on the first turn only the launch's own worktree may be known.
import { readFileSync } from "node:fs";
import { join } from "node:path";

import type { Run } from "../bridge/orchestra-run-types.ts";
import { sameTreePath } from "../bridge/orchestra-tree-path.ts";
import { envName, tool } from "../delivery/index.ts";
import { pinCapabilities, pinnedCapabilities } from "./dev-oracle.ts";
import { seamRunDir } from "./seam-path.ts";
import { authDirFromEnv } from "./standings.ts";

const expected = ["collab", "oracle", "stand"].map(tool);

export function checkBbTools(list: { name: string }[]): void {
  const names = list.map((t) => t.name);
  if (names.length !== expected.length || !expected.every((name) => names.includes(name)))
    throw new Error(`tools/list: ${names.join(", ")} ≠ ${expected.join(", ")}`);
}

/** The profile of the launch this process runs for. Pinned for the process once found: bb
 * raises a harness process per thread, and its environment is left as it is — the thread's
 * shell commands would inherit it. */
export function bbProfile(
  cwd = process.cwd(),
  unread: (why: string) => void = () => {},
): Run["bb_capabilities"] {
  const thread = process.env.BB_THREAD_ID?.trim();
  if (!thread) return;
  // The process stays narrow past its row's end: a half raised again must not come up broad.
  if (pinnedCapabilities() === "oracle,collab") return "oracle,collab";
  const file = join(seamRunDir(authDirFromEnv()), "orchestra-runs.json");
  try {
    const { runs } = JSON.parse(readFileSync(file, "utf8")) as { runs: Record<string, Run> };
    const found = Object.values(runs).filter(
      (r) =>
        r.bb &&
        ["preparing", "launched", "raised", "ambiguity", "dormant"].includes(r.state) &&
        (r.bb.thread ? r.bb.thread === thread : sameTreePath(r.worktree, cwd)),
    );
    if (found.length !== 1 || found[0].bb_capabilities !== "oracle,collab") return;
    pinCapabilities(found[0].bb_capabilities);
    return found[0].bb_capabilities;
  } catch (e) {
    // An unread registry must not take the tools of every bb thread: said aloud, raised as usual.
    if ((e as NodeJS.ErrnoException).code !== "ENOENT") unread(`${file}: ${(e as Error).message}`);
  }
  return;
}

/** The environment that narrows the launch's own root bridge; a satellite drops both keys. */
export const profileEnv = (profile: Run["bb_capabilities"]): Record<string, string> =>
  profile ? { [envName("DEV_ORACLE")]: profile, [envName("BRIDGE_CAPABILITIES")]: profile } : {};
