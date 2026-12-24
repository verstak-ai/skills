// The lock of the earlier third-party installer, as a legacy to take over (#14570,
// @nks/nks-dev): entries of our set whose directory is byte for byte the entry's tree become
// ours, and only those entries leave the lock — every other entry and the key order stay.
import {
  existsSync,
  lstatSync,
  readFileSync,
  realpathSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";

import { envOf } from "../shared/scope.ts";
import { tempBeside } from "../shared/skillledger.ts";
import { lockPlaces } from "../shared/skilllock.ts";

export interface LegacyLock {
  path: string;
  text: string;
  skills: Record<string, unknown>;
}

/** The lock that speaks for root; none, or one that does not parse — null: it proves nothing. */
export function readLegacyLock(root: string): LegacyLock | null {
  const path = lockPlaces(root, envOf("XDG_STATE_HOME")).find((p) => existsSync(p));
  if (!path) return null;
  try {
    const text = readFileSync(path, "utf8");
    const skills = (JSON.parse(text) as { skills?: unknown }).skills;
    if (!skills || typeof skills !== "object" || Array.isArray(skills)) return null;
    return { path, text, skills: skills as Record<string, unknown> };
  } catch {
    return null;
  }
}

/** Take the names out of the lock atomically; false — it changed meanwhile, the next run retries. */
export function dropFromLegacy(lock: LegacyLock, names: string[]): boolean {
  const at = realpathSync(lock.path); // a linked lock is rewritten where it lies
  const stat = lstatSync(at);
  if (stat.nlink > 1) return false; // a rename would split it from its other name
  const parsed = JSON.parse(lock.text) as { skills: Record<string, unknown> };
  for (const name of names) delete parsed.skills[name];
  const indent = /\n([ \t]+)"/.exec(lock.text)?.[1];
  const text = JSON.stringify(parsed, null, indent) + (lock.text.endsWith("\n") ? "\n" : "");
  const temp = tempBeside(at);
  try {
    writeFileSync(temp, text, { flag: "wx", mode: stat.mode & 0o777 });
    if (readFileSync(at, "utf8") !== lock.text) return false;
    renameSync(temp, at);
    return true;
  } finally {
    rmSync(temp, { force: true });
  }
}
