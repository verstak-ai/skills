// Cleanup is a separate, fail-closed transition after exact client exit and confirmed stop (#7517).
import { closeSync, existsSync, fstatSync, lstatSync, openSync, unlinkSync } from "node:fs";
import { join } from "node:path";

import { seatHeldLive } from "./orchestra-bb-idle.ts";
import { legacyRow } from "./orchestra-legacy-row.ts";
import { readRuns, type Run, runIdentity, writeRuns } from "./orchestra-runs.ts";
import { removeTemporary } from "./orchestra-temporary.ts";
import { evictReproducibleBuildCaches } from "./orchestra-tree-caches.ts";
import {
  directory,
  type Git,
  git,
  gitText,
  inspectTree,
  OID,
  treeContent,
} from "./orchestra-tree-check.ts";
import { sameTreePath } from "./orchestra-tree-path.ts";
import { clientGone, keepProof } from "./orchestra-tree-proof.ts";
import { recheckDue, recheckKept } from "./orchestra-tree-recheck.ts";
import { OPERATION } from "./orchestra-tree-types.ts";

/** Ended — or a dsh launch refused by its own exit before any session (#10777). */
const over = (r: Run): boolean =>
  r.state === "ended" ||
  (r.state === "refused" && !!(r.dsh?.exit || r.bb?.exit)) ||
  (r.state === "no_seat" && !!r.bb?.exit);

export async function cleanupTree(
  authDir: string,
  runs: Record<string, Run>,
  key: string,
  execute: Git = git,
  platform: NodeJS.Platform = process.platform,
): Promise<string | null> {
  const r = runs[key],
    t = r.tree;
  if (!t || t.state === "removed") return null;
  if (legacyRow(r)) return "tree_address_unproven";
  if (t.state !== "ready") return t.why ?? "tree_cleanup_unverified";
  if (!over(r) || !clientGone(r) || r.closed !== "client_exited" || !t.exit)
    return "tree_client_unverified";
  // A live session of this daemon still holds the run's seat or thread (graph @nks/nks-dev,
  // node #14888): the runtime a bb restart left alive works in this tree — its removal waits
  // for that session's end. Deferred, not retained: the row stays ready and an ordinary later
  // pass removes it.
  if (seatHeldLive(r)) return "tree_seat_live";
  keepProof(r);
  const identity = runIdentity(r);
  const current = () => {
    const latest = readRuns(authDir)[key];
    return (
      !!latest &&
      runIdentity(latest) === identity &&
      over(latest) &&
      clientGone(latest) &&
      latest.closed === "client_exited"
    );
  };
  const retain = (why: string) => {
    t.state = "retained";
    t.why = why;
    if (current()) writeRuns(authDir, runs);
    return why;
  };
  if (!current()) return "tree_superseded";
  if (t.temporary) {
    const why = removeTemporary(authDir, runs, key);
    return why ? retain(why) : null;
  }
  if (platform === "win32") return retain("tree_clean_win32_unverified");
  if (
    !t.identity ||
    !OPERATION.test(t.operation) ||
    !r.worktree ||
    !sameTreePath(t.path, r.worktree) ||
    !sameTreePath(t.path, join(t.source, ".worktrees", `orchestra-${t.operation}`)) ||
    !OID.test(t.baseOID) ||
    t.realm !== r.realm ||
    t.room !== r.room ||
    t.invite !== r.invite ||
    !directory(t.source)
  )
    return retain("tree_identity_unverified");
  let lock: { fd: number; path: string; dev: number; ino: number } | undefined;
  try {
    const common = await gitText(
      t.source,
      ["rev-parse", "--path-format=absolute", "--git-common-dir"],
      execute,
    );
    if (
      !sameTreePath(common, t.commonDir) ||
      JSON.stringify(await inspectTree(t, execute)) !== JSON.stringify(t.identity)
    )
      return retain("tree_identity_unverified");
    await evictReproducibleBuildCaches(t, current, execute);
    const invalid = await treeContent(t, execute, true);
    if (invalid) return retain(invalid);
    if (!current()) return "tree_superseded";
    // A detached commit updates this HEAD through HEAD.lock. Hold it across the final check
    // and remove, so a clean new commit cannot race the base-OID guard and be discarded.
    const lockPath = join(t.identity.gitDir, "HEAD.lock");
    try {
      const fd = openSync(lockPath, "wx", 0o600);
      const s = fstatSync(fd);
      lock = { fd, path: lockPath, dev: s.dev, ino: s.ino };
    } catch {
      return retain("tree_head_locked");
    }
    if (JSON.stringify(await inspectTree(t, execute)) !== JSON.stringify(t.identity))
      return retain("tree_identity_unverified");
    const changed = await treeContent(t, execute, true);
    if (changed) return retain(changed);
    if (!current()) return "tree_superseded";
    t.state = "removing";
    writeRuns(authDir, runs);
    // Its own lock (orchestra-tree.ts) holds off every other remover; a tree of an older bridge
    // has none, and its refused unlock changes nothing — the remove below decides.
    await execute(t.source, ["worktree", "unlock", "--", t.path], 10_000);
    const removed = await execute(t.source, ["worktree", "remove", "--", t.path], 30_000);
    if (removed.code !== 0 || existsSync(t.path) || existsSync(t.identity.gitDir))
      return retain("tree_remove_unverified");
    t.state = "removed";
    delete t.why;
    if (!current()) return "tree_superseded";
    writeRuns(authDir, runs);
    return null;
  } catch {
    return retain("tree_cleanup_unverified");
  } finally {
    if (lock) {
      closeSync(lock.fd);
      try {
        const s = lstatSync(lock.path);
        if (!s.isSymbolicLink() && s.dev === lock.dev && s.ino === lock.ino) unlinkSync(lock.path);
      } catch {
        /* removed metadata, or leave a changed lock untouched */
      }
    }
  }
}

/** Ready trees of ended runs are cleaned; kept ones are looked at again (orchestra-tree-recheck.ts). */
export async function cleanupEndedTrees(
  authDir: string,
  runs: Record<string, Run>,
  now = Date.now(),
): Promise<void> {
  // A row under its former address is nobody's proven launch: its tree is left as it lies (#15497).
  for (const [key, r] of Object.entries(runs).filter(([, x]) => !legacyRow(x)))
    if (r.tree?.state === "ready" && over(r)) {
      const why = await cleanupTree(authDir, runs, key);
      if (why) r.why = why;
    } else if (over(r) && recheckDue(r, now))
      await recheckKept(authDir, runs, key, now, cleanupTree);
}
