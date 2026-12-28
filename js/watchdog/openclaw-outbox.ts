// Durable on-disk outbox for `watchdog-openclaw` (graph @nks/nks-dev, nodes #13508, #13509):
// survives standalone launchd SIGTERM/SIGKILL while OpenClaw is down or returning 503,
// because the platform already marked the WebSocket frame delivered on write.
import { mkdirSync, readFileSync, renameSync, unlinkSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

import { isClientKey } from "../shared/client-key.ts";

export interface OutboxRecord {
  message: string;
  keys: string[];
  idempotencyKey: string;
}

/** Outbox path beside the seat's delivered-memory file (.seen -> .openclaw-outbox.json). */
export function outboxPathOf(seenPath: string): string {
  return seenPath.endsWith(".seen")
    ? `${seenPath.slice(0, -5)}.openclaw-outbox.json`
    : `${seenPath}.openclaw-outbox.json`;
}

export function loadOutbox(path: string): OutboxRecord[] {
  try {
    const parsed: unknown = JSON.parse(readFileSync(path, "utf8"));
    if (!Array.isArray(parsed)) throw new Error("invalid_outbox");
    const records = parsed.filter(
      (x): x is OutboxRecord =>
        !!x &&
        typeof x === "object" &&
        typeof (x as OutboxRecord).message === "string" &&
        Array.isArray((x as OutboxRecord).keys) &&
        (x as OutboxRecord).keys.every((k) => typeof k === "string"),
    );
    if (records.length !== parsed.length || records.some((r) => !isClientKey(r.idempotencyKey)))
      throw new Error("unconfirmed_outbox");
    return records;
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw new Error("outbox_migration_required", { cause: e });
  }
}

/** Atomically write remaining items (0600), or unlink when empty. */
export function saveOutbox(path: string, items: readonly OutboxRecord[]): void {
  if (!items.length) return clearOutbox(path);
  try {
    mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
    const tmp = `${path}.${process.pid}.tmp`;
    writeFileSync(tmp, JSON.stringify(items) + "\n", { mode: 0o600, flush: true });
    renameSync(tmp, path);
  } catch {
    throw new Error("outbox_write_failed");
  }
}

export function clearOutbox(path: string): void {
  try {
    unlinkSync(path);
  } catch {
    /* already absent */
  }
}
