// Seam entrance (wire — seam.ts): where the daemon socket lies, whose directory it is
// and who raises the daemon. Shared by both sides: the thin bridge looks for the daemon
// at the same path the daemon listens on.
//
//   <grant dir>/run/       private seam directory: 0700, this user, not a link
//                          (privateDirProblem); otherwise refused
//   run/daemon.sock        daemon socket 0600; a long path — the short private
//                          /tmp/<prefix>-<uid>/daemon-<key>.sock with the same check
//   run/daemon.lock        daemon life lock: one daemon per grant
//   run/daemon.raising     raise election lock: one thin bridge raises
//   run/pipe               Windows: the random part of the pipe name (0600)
import { randomBytes } from "node:crypto";
import {
  linkSync,
  mkdirSync,
  readFileSync,
  renameSync,
  statSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";

import { RUNTIME_PREFIX } from "../delivery/product.ts";
import { pipeNonce, seamKey, seamRunDir, seamSocketPath } from "./seam-path.ts";
import { privateDirProblem, shortSocketDir } from "./standings.ts";

export { seamKey, seamRunDir, seamSocketPath };

const SUN_PATH_MAX = 103;

/**
 * Local entrance of the daemon's orchestration door (bridge/orchestra-door.ts): the same private
 * directories as the seam, its own socket file; create=false reads the pipe name only. The
 * door lives and dies with the daemon — a dead daemon's socket is removed by the next one.
 */
export function orchestraDoorPath(authDir: string, create = true): string {
  const key = seamKey(authDir);
  if (process.platform === "win32")
    return `\\\\.\\pipe\\${RUNTIME_PREFIX}-orchestra-${key}-${pipeNonce(authDir, create)}`;
  const inRun = join(seamRunDir(authDir), "orchestra.sock");
  if (Buffer.byteLength(inRun) <= SUN_PATH_MAX) return inRun;
  return join(shortSocketDir(), `orchestra-${key}.sock`);
}

/**
 * Whether the entrance is fit: the seam and socket directories belong to this user
 * with no group or other rights (created 0700). Otherwise why not: the thin bridge
 * runs full, the daemon does not listen. Not checked on Windows (a limit).
 * create=false only checks existing directories, for a read-only probe.
 */
export function seamEntranceProblem(authDir: string, create = true): string | null {
  if (process.platform === "win32") return null;
  const run = seamRunDir(authDir);
  try {
    if (create) mkdirSync(dirname(run), { recursive: true, mode: 0o700 }); // grant directory; its rights are not the seam's concern
  } catch (e) {
    return `${dirname(run)}: ${(e as Error).message}`;
  }
  const bad = privateDirProblem(run, create);
  if (bad) return bad;
  const sockDir = dirname(seamSocketPath(authDir, create));
  return sockDir === run ? null : privateDirProblem(sockDir, create);
}

/** Daemon raise election lock: one raises. */
export const seamRaiseLockPath = (authDir: string): string =>
  join(seamRunDir(authDir), "daemon.raising");

/** Daemon life lock: one daemon per grant directory. */
export const seamDaemonLockPath = (authDir: string): string =>
  join(seamRunDir(authDir), "daemon.lock");

// --- file lock (after refreshlock and satellite claims) ------------------------

interface LockBody {
  pid: number;
  token: string;
  started_at: number;
}

export type FileLock =
  | {
      held: true;
      release(): void;
      /** false — another took it over meanwhile */ owned(): boolean;
    }
  | {
      held: false;
      /** held by a live process — null; otherwise why the lock cannot be taken */ fault:
        string | null;
      /** who holds it, when held by a live process */
      holder?: { pid: number; started_at: number };
    };

// Seam locks lie in a 0700 private directory, so their owner is always this user:
// EPERM from kill(pid, 0) means the pid was reused by another user — the owner is dead.
export const ownPidAlive = (pid: unknown): boolean => {
  if (!Number.isInteger(pid) || (pid as number) <= 0) return false;
  try {
    process.kill(pid as number, 0);
    return true;
  } catch {
    return false;
  }
};

const readLock = (path: string): LockBody | null => {
  try {
    return JSON.parse(readFileSync(path, "utf8")) as LockBody;
  } catch {
    return null;
  }
};

/** How long an empty lock may be one just being written: only a disk without hard links has such. */
const BIRTH_MS = 1_000;

/** Put a written file at `path` unless something lies there; false — it does. A disk without hard
 * links creates it exclusively instead: for a moment it lies there empty, and whoever is stopped
 * in that moment may fill a file already carried away — so it is asked whose the name is. A link
 * needs no asking: what it puts there is whole from the first, never empty. */
function publish(tmp: string, path: string): boolean {
  const taken = (e: unknown): boolean => (e as NodeJS.ErrnoException).code === "EEXIST";
  try {
    linkSync(tmp, path);
    return true;
  } catch (e) {
    if (taken(e)) return false;
  }
  const body = readFileSync(tmp, "utf8");
  try {
    writeFileSync(path, body, { mode: 0o600, flag: "wx" });
  } catch (e) {
    if (taken(e)) return false;
    throw e;
  }
  try {
    return readFileSync(path, "utf8") === body;
  } catch {
    return false; // carried away and not taken yet
  }
}

const beingBorn = (path: string): boolean => {
  const s = statSync(path, { throwIfNoEntry: false });
  return s?.size === 0 && Math.abs(Date.now() - s.mtimeMs) < BIRTH_MS;
};

/**
 * Take the lock: link() publishes an already written file atomically (EEXIST — taken).
 * An abandoned one (owner not a live own process, or older than staleMs) is renamed
 * away and removed only by whoever carried it, checking the token; a live lock carried
 * by mistake is put back. A filesystem refusal (EACCES, EROFS…) is a fault at once.
 */
export function takeFileLock(path: string, staleMs: number): FileLock {
  const token = `${process.pid}-${randomBytes(8).toString("hex")}`;
  const body = JSON.stringify({ pid: process.pid, token, started_at: Date.now() });
  const owned = (): boolean => readLock(path)?.token === token;
  const release = () => {
    if (owned()) {
      try {
        unlinkSync(path);
      } catch {}
    }
  };
  const claim = (): boolean => {
    const tmp = `${path}.${token}`;
    writeFileSync(tmp, body, { mode: 0o600 });
    try {
      return publish(tmp, path);
    } finally {
      try {
        unlinkSync(tmp);
      } catch {}
    }
  };
  try {
    if (claim()) return { held: true, release, owned };
    // Looked at before it is read: one filled in between is then read whole, not judged empty.
    const newborn = beingBorn(path);
    const held = readLock(path);
    if (held && ownPidAlive(held.pid) && Date.now() - held.started_at < staleMs)
      return { held: false, fault: null, holder: { pid: held.pid, started_at: held.started_at } };
    if (!held && newborn) return { held: false, fault: null };
    const mistake = carryAwayStale(path, held?.token);
    if (mistake) return { held: false, fault: mistake.putBack ? null : mistake.word };
    return claim() ? { held: true, release, owned } : { held: false, fault: null };
  } catch (e) {
    return { held: false, fault: `${path}: ${(e as Error).message}` };
  }
}

/**
 * Carry away an abandoned lock with staleToken: rename to a unique name, remove only
 * one's own. null — carried (or by another); otherwise a live one was carried by
 * mistake: putBack — returned (the lock is held), else left aside.
 */
export function carryAwayStale(
  path: string,
  staleToken: string | undefined,
): { putBack: boolean; word: string } | null {
  const away = `${path}.stale-${process.pid}-${randomBytes(6).toString("hex")}`;
  try {
    renameSync(path, away);
  } catch {
    return null; // another carried it — it will take it
  }
  if (readLock(away)?.token !== staleToken) {
    // A live lock replaced the abandoned one before rename: publish it back — never
    // over a lock a third party took meanwhile.
    let back = false;
    try {
      back = publish(away, path);
    } catch {}
    if (!back) {
      return {
        putBack: false,
        word: `a live lock was carried away by mistake and could not be put back (${path} is taken again); it is left as ${away}`,
      };
    }
    try {
      unlinkSync(away);
    } catch {}
    return {
      putBack: true,
      word: `a live lock was carried away by mistake and put back — ${path} is held`,
    };
  }
  try {
    unlinkSync(away);
  } catch {}
  return null;
}
