// The daemon's registry of its launches (graph @nks/nks-dev, nodes #7517, #7518, #5042): one
// row per invite it raised, keyed graph|case|invite, beside the flag. The orchestrator's right
// ends at its own launches — only a row here is ever extinguished. A key once written is never
// raised again: a new raising takes a new invite.
import { randomUUID } from "node:crypto";
import {
  closeSync,
  existsSync,
  fsyncSync,
  mkdirSync,
  openSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";

import { seamRunDir } from "../shared/seam-entrance.ts";
import { processEnd } from "./orchestra-process-end.ts";
import { markEnds } from "./orchestra-run-end.ts";
import type { Run, RunState } from "./orchestra-run-types.ts";
import { mergeRuns, rememberRuns, runIdentity, runsDirty } from "./orchestra-runs-delta.ts";
import { commitStaged, locked, stagedPath } from "./orchestra-runs-lock.ts";

export type { Run, RunState } from "./orchestra-run-types.ts";
export { runIdentity } from "./orchestra-runs-delta.ts";

export const LIVE: readonly RunState[] = [
  "preparing",
  "ambiguity",
  "launched",
  "raised",
  "stopping",
];
export const runKey = (realm: string, room: string, invite: number): string =>
  `${realm}|${room}|${invite}`;

/** A clone of a repository Orca did not know (#10078), one row per repository: a failure
 * stands until the launcher description it ran under changes. */
export interface CloneRow {
  state: "cloning" | "cloned" | "failed";
  at: string;
  /** The description's fingerprint (orchestra-clone.ts specOf). */
  spec: string;
  why?: string;
  /** The failure was said once by a tact; later tacts say clone_failed_before. */
  told?: boolean;
  /** cloning: the client gave up (runtime_timeout), git goes on in Orca's runtime — no clone
   * of any daemon's, so no clone_interrupted; it is awaited until at + the clone's window. */
  runtime?: boolean;
}

const file = (authDir: string): string => join(seamRunDir(authDir), "orchestra-runs.json");

function readFile(authDir: string): {
  runs: Record<string, Run>;
  clones: Record<string, CloneRow>;
} {
  try {
    const f = JSON.parse(readFileSync(file(authDir), "utf8")) as {
      runs?: unknown;
      clones?: unknown;
    };
    if (
      !f ||
      !f.runs ||
      typeof f.runs !== "object" ||
      Array.isArray(f.runs) ||
      (f.clones !== undefined &&
        (!f.clones || typeof f.clones !== "object" || Array.isArray(f.clones)))
    )
      throw new Error("registry_schema_invalid");
    const obj = <T>(v: unknown): Record<string, T> =>
      v && typeof v === "object" ? (v as Record<string, T>) : {};
    return { runs: obj<Run>(f.runs), clones: obj<CloneRow>(f.clones) };
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return { runs: {}, clones: {} };
    throw new Error("orchestra_registry_unreadable", { cause: e });
  }
}

function writeFile(
  authDir: string,
  f: { runs: Record<string, Run>; clones: Record<string, CloneRow> },
  owned: () => boolean,
): void {
  mkdirSync(seamRunDir(authDir), { recursive: true, mode: 0o700 });
  const tmp = stagedPath(file(authDir), randomUUID());
  const fd = openSync(tmp, "wx", 0o600);
  try {
    writeFileSync(fd, JSON.stringify(f) + "\n");
    fsyncSync(fd);
  } finally {
    closeSync(fd);
  }
  try {
    commitStaged(tmp, file(authDir), owned);
  } catch (e) {
    rmSync(tmp, { force: true });
    throw e;
  }
  if (process.platform !== "win32") {
    const directory = openSync(seamRunDir(authDir), "r");
    try {
      fsyncSync(directory);
    } finally {
      closeSync(directory);
    }
  }
}

export const readRuns = (authDir: string): Record<string, Run> =>
  rememberRuns(authDir, readFile(authDir).runs);

/** The local stop may finish while a tact awaits the API: its observed close is monotonic. */
export function syncClosed(runs: Record<string, Run>, latest: Record<string, Run>): void {
  for (const [key, r] of Object.entries(runs)) {
    const stored = latest[key];
    if (stored && runIdentity(stored) === runIdentity(r)) {
      if (stored.closed) r.closed = stored.closed;
      if (stored.process_end) r.process_end = stored.process_end;
    }
  }
}

/** Patch only this still-current Run, synchronously against the latest registry, before ack.
 * `by` — the daemon's own confirmed close (orchestra-process-end.ts). */
export function recordRunClosed(authDir: string, key: string, expected: Run, by?: string): boolean {
  return locked(file(authDir), (owned) => {
    const f = readFile(authDir);
    const r = f.runs[key];
    if (!r || !LIVE.includes(r.state) || runIdentity(r) !== runIdentity(expected)) return false;
    r.closed = "client_exited";
    const at = new Date().toISOString();
    if (r.exec) r.exec.exit = at;
    if (r.tree) r.tree.exit = at;
    r.process_end ??= processEnd(r, at, by);
    writeFile(authDir, f, owned);
    return true;
  });
}

/** Terminal rows past this age with no live BB thread, live tree, or pending revoke are compacted (#15067). */
export const RUN_RETENTION_MS = 7 * 24 * 60 * 60 * 1000;
const PRUNE_INTERVAL_MS = 5 * 60_000;
const lastPruned = new Map<string, number>();

export function pruneTerminalRuns(runs: Record<string, Run>, now = Date.now()): boolean {
  const candidates = new Set<string>();
  for (const [key, r] of Object.entries(runs)) {
    if (r.state !== "ended" && r.state !== "refused" && r.state !== "no_seat") continue;
    if (r.own_revoke === "due") continue;
    if (r.bb?.thread && !r.bb.archived) continue;
    if (r.tree && r.tree.state !== "removed" && existsSync(r.tree.path)) continue;
    const at = Date.parse(r.end?.at ?? r.at);
    if (!Number.isFinite(at) || now - at < RUN_RETENTION_MS) continue;
    candidates.add(key);
  }
  if (!candidates.size) return false;
  // Never prune the newest ended row of a (realm, room, karta) group while an older row in the
  // same group survives — otherwise deleting a newer foreign_stop could resurrect an older
  // admitted run for inheritCall (#12741, #15067).
  const survivingGroups = new Set<string>();
  const groupKey = (r: Run): string => `${r.realm}|${r.room.toLowerCase()}|${r.karta}`;
  for (const [key, r] of Object.entries(runs))
    if (!candidates.has(key)) survivingGroups.add(groupKey(r));
  const newestEndedByGroup = new Map<string, { key: string; at: number }>();
  for (const [key, r] of Object.entries(runs)) {
    if (r.state !== "ended") continue;
    const g = groupKey(r);
    const at = Date.parse(r.at) || 0;
    const cur = newestEndedByGroup.get(g);
    if (!cur || at > cur.at) newestEndedByGroup.set(g, { key, at });
  }
  let pruned = false;
  for (const key of candidates) {
    const r = runs[key];
    const g = groupKey(r);
    if (survivingGroups.has(g) && newestEndedByGroup.get(g)?.key === key) continue;
    delete runs[key];
    pruned = true;
  }
  return pruned;
}

export function writeRuns(authDir: string, runs: Record<string, Run>): void {
  markEnds(runs);
  const now = Date.now();
  const duePrune = now - (lastPruned.get(authDir) ?? 0) >= PRUNE_INTERVAL_MS;
  const dirty = runsDirty(authDir, runs);
  if (!dirty && !duePrune) return;
  if (!dirty && duePrune) {
    lastPruned.set(authDir, now);
    if (!pruneTerminalRuns({ ...runs }, now)) return;
  }
  let didWrite = false;
  locked(file(authDir), (owned) => {
    const f = readFile(authDir);
    syncClosed(runs, f.runs);
    const merged = mergeRuns(authDir, runs, f.runs);
    const pruned = duePrune && pruneTerminalRuns(merged, now);
    if (duePrune) lastPruned.set(authDir, now);
    if (!dirty && !pruned) return;
    didWrite = true;
    writeFile(authDir, { runs: merged, clones: f.clones }, owned);
  });
  if (didWrite) rememberRuns(authDir, runs, true);
}

/** Rows changed in place, keys included, on the latest registry under its lock and laid by one
 * replacement of the file: an interrupted write leaves the former one whole. `move` answers whether
 * anything changed. */
export function moveRuns(authDir: string, move: (runs: Record<string, Run>) => boolean): void {
  locked(
    file(authDir),
    (owned) => {
      const f = readFile(authDir);
      if (move(f.runs)) writeFile(authDir, f, owned);
    },
    true,
  );
}

export const readClones = (authDir: string): Record<string, CloneRow> => readFile(authDir).clones;

/** One clone row set, or dropped with null; the runs on disk stay as they lie. */
export function writeClone(authDir: string, repository: string, row: CloneRow | null): void {
  locked(file(authDir), (owned) => {
    const f = readFile(authDir);
    if (row) f.clones[repository] = row;
    else delete f.clones[repository];
    writeFile(authDir, f, owned);
  });
}
