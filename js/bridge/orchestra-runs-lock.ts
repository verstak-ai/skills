// One read-merge-write of the launch registry at a time across processes (graph @nks/nks-dev,
// node #14533): a daemon leaving for its successor and a full bridge past the daemon write it too.
// The decision about the orchestrator (orchestra-flag.ts, #14646) goes by the same lock of its own.
// The lock is held for milliseconds. A dead holder's is taken over at once, a live one's after
// LOCK_STALE_MS — a stopped process must not keep every run from being recorded. What makes that
// safe is the staged file: a writer lays the new registry beside it as `*.staged` and renames it
// over, and whoever takes the lock removes every staged file BEFORE it reads. So a former holder's
// rename either came before that reading, or fails for want of its file, wherever it was stopped;
// a file staged after the takeover is refused by `owned`. The loser reads and merges anew. A lock
// the filesystem refuses does not hold the registry's write either; a `must` write is refused then.
import { mkdirSync, readdirSync, renameSync, rmSync } from "node:fs";
import { basename, dirname, join } from "node:path";

import { type FileLock, takeFileLock } from "../shared/seam-entrance.ts";

const LOCK_STALE_MS = 5_000;
const LOCK_PAUSE = new Int32Array(new SharedArrayBuffer(4));

/** Thrown by a write whose lock went to another writer: nothing was replaced. */
class LockLost extends Error {}

const STAGED = ".staged";
export const stagedPath = (registry: string, id: string): string => `${registry}.${id}${STAGED}`;

/** Put the staged file in the registry's place, or say the lock was lost. */
export function commitStaged(staged: string, registry: string, owned: () => boolean): void {
  if (!owned()) throw new LockLost();
  try {
    renameSync(staged, registry);
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") throw new LockLost();
    throw e;
  }
}

function dropStaged(registry: string): void {
  const dir = dirname(registry);
  for (const name of readdirSync(dir))
    if (name.startsWith(`${basename(registry)}.`) && name.endsWith(STAGED))
      rmSync(join(dir, name), { force: true });
}

function take(path: string): FileLock {
  const until = Date.now() + 2 * LOCK_STALE_MS;
  for (;;) {
    const lock = takeFileLock(path, LOCK_STALE_MS);
    if (lock.held || lock.fault || Date.now() >= until) return lock;
    Atomics.wait(LOCK_PAUSE, 0, 0, 5);
  }
}

/** `act` reads and writes the registry; it runs again when its lock was lost before the write.
 * `must` — never without the lock: not taken, it throws and nothing is written. */
export function locked<T>(registry: string, act: (owned: () => boolean) => T, must = false): T {
  mkdirSync(dirname(registry), { recursive: true, mode: 0o700 });
  for (;;) {
    const lock = take(`${registry}.lock`);
    try {
      if (lock.held) dropStaged(registry);
      else if (must) throw new Error(lock.fault ?? `${registry}.lock is held`);
      return act(() => !lock.held || lock.owned());
    } catch (e) {
      if (!(e instanceof LockLost)) throw e;
    } finally {
      if (lock.held) lock.release();
    }
  }
}
