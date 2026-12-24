// The one writer of the person's home (#14570, @nks/nks-dev): whatever the delivery puts there or
// takes away goes through here, under one lock beside the home bridge — one per home, whatever
// grant directory the caller has. A dead owner's lock is carried away by the next run. Nothing
// slow happens under it, downloads are over before it is taken, so a live owner is waited for.
import {
  chmodSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";

import { homeBridgePath } from "../shared/home.ts";
import { type HomeLedger, readHomeLedger, writeHomeLedger } from "../shared/homeledger.ts";
import { takeFileLock } from "../shared/seam-entrance.ts";
import { clearTemps, tempBeside } from "../shared/skillledger.ts";
import { blobHash } from "../shared/skilltree.ts";

const STALE_MS = 5 * 60_000;
const WAIT_MS = 20_000;

export const homeWriterLock = (): string => join(dirname(homeBridgePath()), "delivery.lock");

export async function asWriter<T>(fn: () => T): Promise<T> {
  mkdirSync(dirname(homeWriterLock()), { recursive: true, mode: 0o700 });
  const until = Date.now() + WAIT_MS;
  for (;;) {
    const lock = takeFileLock(homeWriterLock(), STALE_MS);
    if (lock.held) {
      try {
        return fn();
      } finally {
        lock.release();
      }
    }
    if (lock.fault) throw new Error(lock.fault);
    if (Date.now() > until) throw new Error(`writer_busy: pid ${lock.holder?.pid ?? "?"}`);
    await new Promise((r) => setTimeout(r, 100));
  }
}

let installing: string | null = null;
/** From here on the first change marks the installation of this release as begun; null — none runs. */
export const beginInstall = (version: string | null): void => void (installing = version);

/** Change the record; under the lock. */
export function record(change: (ledger: HomeLedger) => void): void {
  const ledger = readHomeLedger();
  if (installing) ledger.begun = installing;
  change(ledger);
  writeHomeLedger(ledger);
}

/** What stands at path: its bytes; null — nothing; "other" — a link, a directory. */
export function standing(path: string): Buffer | null | "other" {
  const stat = lstatSync(path, { throwIfNoEntry: false });
  if (!stat) return null;
  return stat.isFile() ? readFileSync(path) : "other";
}

/** New bytes by a rename, so that no reader meets half a file. */
export function replace(path: string, body: Buffer, mode: number): void {
  mkdirSync(dirname(path), { recursive: true });
  const temp = tempBeside(path);
  try {
    writeFileSync(temp, body, { mode, flush: true });
    chmodSync(temp, mode); // the umask does not decide who may run it
    renameSync(temp, path);
  } finally {
    rmSync(temp, { force: true });
  }
}

/** The person's by an earlier judgement, and still there. */
export const isKept = (path: string): boolean =>
  !!readHomeLedger().kept?.includes(path) && standing(path) !== null;
/**
 * A directory of ours the person changed, left by a removal: theirs from now on, as a kept file
 * is — not written and not removed any more. Only an emptied place is free again.
 */
export function keepDir(path: string): void {
  record((l) => void (l.kept = [...new Set([...(l.kept ?? []), path])]));
}
/**
 * Directories kept earlier that the delivery laid whole again: its own once more, as `layFile`
 * has a kept file back. A record not ours to understand is left alone here.
 */
export function takeDirsBack(paths: readonly string[]): void {
  let kept: string[];
  try {
    kept = readHomeLedger().kept ?? [];
  } catch {
    return;
  }
  const back = paths.filter((p) => kept.includes(p));
  if (back.length) record((l) => void (l.kept = l.kept?.filter((p) => !back.includes(p))));
}
const disown = (l: HomeLedger, path: string): void => {
  delete l.files[path];
  l.kept = [...(l.kept ?? []), path];
};
const free = (l: HomeLedger, path: string): void =>
  void (l.kept = l.kept?.filter((p) => p !== path));

/**
 * Put a file of ours; whether the place may be ours is the caller's judgement. `same` — it
 * stands already; `link` — a link or a directory stands there; `kept` — the person's file does:
 * both are left alone.
 */
export function layFile(path: string, body: Buffer | string, mode = 0o644) {
  const next = Buffer.from(body);
  const now = standing(path);
  if (now === "other") return "link";
  if (isKept(path)) return "kept";
  const sha = blobHash(next);
  const before = readHomeLedger().files[path];
  const runs = !(mode & 0o100) || process.platform === "win32" || !!(modeOf(path) & 0o100);
  if (now?.equals(next) && runs) {
    if (before?.sha !== sha) record((l) => void (l.files[path] = { sha }));
    return "same";
  }
  // The bytes replaced are remembered as ours only when they were.
  const was = now && before && [before.sha, before.was].includes(blobHash(now));
  record((l) => {
    free(l, path);
    l.files[path] = { sha, ...(was ? { was: blobHash(now) } : {}) };
  });
  replace(path, next, mode);
  return "laid";
}
const modeOf = (path: string): number => lstatSync(path, { throwIfNoEntry: false })?.mode ?? 0;

/** Take a recorded file away; bytes that are not ours stay, and are the person's from now on. */
export function dropFile(path: string): "removed" | "absent" | "edited" {
  const laid = readHomeLedger().files[path];
  clearTemps(path); // a write broken before its rename
  const now = standing(path);
  const ours = !!laid && !!now && now !== "other" && [laid.sha, laid.was].includes(blobHash(now));
  if (ours) rmSync(path);
  record((l) => {
    if (laid && now && !ours) disown(l, path);
    else delete l.files[path];
  });
  return ours ? "removed" : now ? "edited" : "absent";
}

/** The person's files that still stand; places they emptied are forgotten. */
export function keptFiles(): string[] {
  const { kept = [] } = readHomeLedger();
  const gone = kept.filter((p) => standing(p) === null);
  if (gone.length) record((l) => gone.forEach((p) => free(l, p)));
  return kept.filter((p) => !gone.includes(p));
}
