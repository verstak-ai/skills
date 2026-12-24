// `bb thread spawn` under the caller's thread (graph @nks/nks-dev, #14523). The parent is only a
// place in bb's list: a thread gone or archived is left out, and a refusal of bb over the parent
// itself — it may go in between, or stand at bb's own depth bound — is answered by a root launch at
// once, no failure of the launch. bb checks the parent before it makes a thread (0.52.0, HTTP 400
// parent_thread_invalid), so the second spawn never makes a second one.
import { bbEnv, bbRun, bbSpawnArgv } from "./orchestra-bb.ts";
import { bearBy } from "./orchestra-birth.ts";
import type { LaunchPass } from "./orchestra-pass.ts";

const PARENT_REFUSED = /parent_thread_invalid|Parent thread is invalid|error: .*--parent-/;

/** The parent as bb knows it now: null — no such thread, deleted or archived. An unread answer
 * keeps it: the spawn itself is judged then. */
async function liveParent(bin: string, id: string): Promise<string | null> {
  const res = await bbRun(bin, ["thread", "show", id, "--json"], undefined, 10_000);
  if (/thread_not_found|Thread not found/i.test(`${res.err}\n${res.out}`)) return null;
  try {
    const x = JSON.parse(res.out) as { thread?: { archivedAt?: unknown; deletedAt?: unknown } };
    return x.thread?.archivedAt || x.thread?.deletedAt ? null : id;
  } catch {
    return id;
  }
}

export async function spawnThread(
  bin: string,
  spec: Parameters<typeof bbSpawnArgv>[0],
  launch: { project: string; worktree: string; model: string; title: string; parent?: string },
  prompt: string,
  pass: LaunchPass,
): Promise<{ code: number | string; out: string; err: string; withheld?: string }> {
  const { project, worktree, model, title } = launch;
  const parent = launch.parent ? await liveParent(bin, launch.parent) : null;
  const spawn = (under: string | null): ReturnType<typeof bearBy> =>
    bearBy(pass, [bin], bbSpawnArgv(spec, project, worktree, model, title, under), 60_000, {
      env: bbEnv(),
      input: prompt,
    });
  const res = await spawn(parent);
  const refused =
    !!parent &&
    typeof res.code === "number" &&
    res.code !== 0 &&
    PARENT_REFUSED.test(`${res.out}\n${res.err}`);
  return refused ? spawn(null) : res;
}
