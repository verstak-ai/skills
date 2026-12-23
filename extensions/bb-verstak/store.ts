import type { WakeOutbox } from "./watcher.ts";

/** The slice of the plugin's SQLite handle this store uses (bb.storage.database(), node:sqlite). */
export interface SqlStatement {
  run(...params: any[]): { lastInsertRowid: number | bigint; changes: number | bigint };
  all(...params: any[]): unknown[];
}
export interface SqlDb {
  prepare(sql: string): SqlStatement;
}

/** Appended after the bindings table's migrations, in this order. */
export const STORE_MIGRATIONS: readonly string[] = [
  // Frames a watchdog printed (marked delivered at the door) that BB has not accepted yet;
  // each belongs to the thread it was printed for (graph @nks/nks-dev, node #14496).
  `CREATE TABLE IF NOT EXISTS pending_wakes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    standing_key TEXT NOT NULL,
    thread_id TEXT NOT NULL,
    payload TEXT NOT NULL,
    created_at_ms INTEGER NOT NULL
  )`,
  // Seats detached by hand: auto-attach leaves them alone, across BB restarts too.
  `CREATE TABLE IF NOT EXISTS detached (
    standing_key TEXT PRIMARY KEY,
    detached_at_ms INTEGER NOT NULL
  )`,
];

export interface WakeStore {
  outbox: WakeOutbox;
  /** The thread is gone: the frames kept for it go, whatever seat they came by. */
  dropThread(threadId: string): void;
  /** The harness of this thread takes the seat's frames itself: the ones kept for it are repeats.
   * Those kept for another thread stay. Says how many went. */
  dropRepeats(standingKey: string, threadId: string): number;
  /** Detached by hand: kept frames go (no thread wants them), and auto-attach stays away. */
  detach(standingKey: string): void;
  /** Attached by hand again: auto-attach may see it again. */
  undetach(standingKey: string): void;
  detachedKeys(): Set<string>;
}

export function wakeStore(db: SqlDb): WakeStore {
  const hold = db.prepare(
    `INSERT INTO pending_wakes (standing_key, thread_id, payload, created_at_ms) VALUES (?, ?, ?, ?)`,
  );
  const release = db.prepare(`DELETE FROM pending_wakes WHERE id = ?`);
  const pending = db.prepare(
    `SELECT id, payload FROM pending_wakes WHERE standing_key = ? AND thread_id = ? ORDER BY id`,
  );
  const dropThread = db.prepare(`DELETE FROM pending_wakes WHERE thread_id = ?`);
  const dropPending = db.prepare(`DELETE FROM pending_wakes WHERE standing_key = ?`);
  const dropRepeats = db.prepare(`DELETE FROM pending_wakes WHERE standing_key = ? AND thread_id = ?`);
  const detach = db.prepare(
    `INSERT INTO detached (standing_key, detached_at_ms) VALUES (?, ?)
     ON CONFLICT(standing_key) DO UPDATE SET detached_at_ms = excluded.detached_at_ms`,
  );
  const undetach = db.prepare(`DELETE FROM detached WHERE standing_key = ?`);
  const detached = db.prepare(`SELECT standing_key FROM detached`);
  return {
    outbox: {
      hold: (b, payload) =>
        Number(hold.run(b.standingKey, b.threadId, payload, Date.now()).lastInsertRowid),
      release: (id) => void release.run(id),
      pending: (b) =>
        (pending.all(b.standingKey, b.threadId) as Array<{ id: number | bigint; payload: string }>).map((r) => ({
          id: Number(r.id),
          payload: r.payload,
        })),
    },
    dropThread: (threadId) => void dropThread.run(threadId),
    dropRepeats: (key, threadId) => Number(dropRepeats.run(key, threadId).changes),
    detach: (key) => {
      dropPending.run(key);
      detach.run(key, Date.now());
    },
    undetach: (key) => void undetach.run(key),
    detachedKeys: () =>
      new Set((detached.all() as Array<{ standing_key: string }>).map((r) => r.standing_key)),
  };
}
