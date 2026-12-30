// A tact owns its delta, not the registry read before its awaits (#9256).
import type { Run } from "./orchestra-runs.ts";

type Runs = Record<string, Run>;
const snapshots = new WeakMap<Runs, { authDir: string; rows: Runs }>();

/** Retain the caller's view, not latest: a second write must not replay untouched stale fields. */
export function rememberRuns(authDir: string, runs: Runs, existingOnly = false): Runs {
  if (existingOnly && snapshots.get(runs)?.authDir !== authDir) return runs;
  snapshots.set(runs, { authDir, rows: structuredClone(runs) });
  return runs;
}

/** The registry without the rows of frozen graphs, and without those `hidden` names, a delta of its
 * own (#8202): what acts on it never sees those rows, and its writes leave them as they lie on
 * disk. */
export function withoutRealms(
  authDir: string,
  runs: Runs,
  frozen: Set<string>,
  hidden: (r: Run) => boolean = () => false,
): Runs {
  const all = Object.entries(runs);
  const seen = all.filter(([, r]) => !frozen.has(r.realm) && !hidden(r));
  return seen.length === all.length ? runs : rememberRuns(authDir, Object.fromEntries(seen));
}

/** Rows lent to a view for reading alone leave it and its baseline together: a write while they
 * were lent took them into the baseline, and their absence would then read as a deletion. */
export function takeBackRows(runs: Runs, lent: readonly (readonly [string, Run])[]): void {
  const base = snapshots.get(runs)?.rows;
  for (const [key, r] of lent)
    if (runs[key] === r) {
      delete runs[key];
      if (base) delete base[key];
    }
}

/** A replacement launch at the same key must never inherit another client's close. */
export const runIdentity = (r: Run): string =>
  JSON.stringify([
    r.realm,
    r.room,
    r.invite,
    r.standing_id,
    r.terminal,
    r.runtime,
    r.harness,
    r.dsh || r.bb ? (r.wakes ?? 0) : r.at,
    r.bb?.thread,
    r.exec?.attempt,
    r.exec?.session,
    r.exec?.incarnation,
    r.tree
      ? [
          r.tree.operation,
          r.tree.path,
          r.tree.commonDir,
          r.tree.baseOID,
          r.tree.identity,
          r.tree.incarnation,
          ...(r.tree.temporary ? [r.tree.temporary] : []),
        ]
      : undefined,
    r.exec
      ? [r.karta, r.launcher, r.model, r.repository, r.worktree, r.exec.server, r.exec.model]
      : undefined,
  ]);

/** Fast dirty check against the caller's read snapshot: false skips lock, read, and fsync (#15067). */
export function runsDirty(authDir: string, runs: Runs): boolean {
  const snapshot = snapshots.get(runs);
  if (!snapshot || snapshot.authDir !== authDir) return true;
  const base = snapshot.rows;
  const baseKeys = Object.keys(base);
  const runKeys = Object.keys(runs);
  if (baseKeys.length !== runKeys.length) return true;
  for (const key of runKeys) {
    if (!Object.hasOwn(base, key)) return true;
    const before = base[key];
    const after = runs[key];
    if (before === after) continue;
    const fields = new Set([...Object.keys(before), ...Object.keys(after)]);
    for (const field of fields) {
      const k = field as keyof Run;
      if (before[k] === after[k]) continue;
      if (JSON.stringify(before[k]) !== JSON.stringify(after[k])) return true;
    }
  }
  return false;
}

/** Plain, untracked records still mean explicit replacement; readRuns snapshots mean a delta. */
export function mergeRuns(authDir: string, runs: Runs, latest: Runs): Runs {
  const snapshot = snapshots.get(runs);
  if (!snapshot || snapshot.authDir !== authDir) return runs;
  const base = snapshot.rows;
  const merged = { ...latest };
  for (const key of new Set([...Object.keys(base), ...Object.keys(runs)])) {
    const before = base[key],
      after = runs[key],
      current = latest[key];
    if (!before) {
      if (after && !current) merged[key] = structuredClone(after);
      continue;
    }
    // A deleted or replaced identity cannot receive any old transition, patch or deletion.
    if (!current || runIdentity(current) !== runIdentity(before)) continue;
    if (!after) {
      delete merged[key];
      continue;
    }
    const row = { ...current };
    for (const field of new Set([...Object.keys(before), ...Object.keys(after)])) {
      const k = field as keyof Run;
      if (JSON.stringify(before[k]) === JSON.stringify(after[k])) continue;
      if (k === "foreign_stop" && row.foreign_stop) continue;
      if (k === "exec" && before.exec && after.exec && current.exec) {
        const exec = { ...current.exec };
        for (const field of new Set([...Object.keys(before.exec), ...Object.keys(after.exec)])) {
          const f = field as keyof NonNullable<Run["exec"]>;
          if (JSON.stringify(before.exec[f]) !== JSON.stringify(after.exec[f])) {
            if (after.exec[f] === undefined) delete exec[f];
            else Object.assign(exec, { [f]: after.exec[f] });
          }
        }
        row.exec = exec;
        continue;
      }
      if (after[k] === undefined) {
        // A foreign stop, once read, is never erased — a writer whose snapshot predates it
        // cannot merge it away (#10995 review 5).
        if (k === "foreign_stop" && row.foreign_stop) continue;
        delete row[k];
      } else Object.assign(row, { [k]: after[k] });
    }
    const firstSeat =
      !!(before.exec || before.tree) &&
      !!(after.exec || after.tree) &&
      !before.standing_id &&
      after.standing_id &&
      runIdentity({ ...after, standing_id: undefined }) === runIdentity(before);
    if (!firstSeat && runIdentity(after) !== runIdentity(before)) {
      delete row.closed;
      delete row.process_end;
      if (row.exec) delete row.exec.exit;
      if (row.tree) {
        row.tree = { ...row.tree };
        delete row.tree.exit;
      }
    }
    merged[key] = row;
  }
  return merged;
}
