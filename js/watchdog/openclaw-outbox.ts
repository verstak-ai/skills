// Durable on-disk outbox for `watchdog-openclaw` (graph @nks/nks-dev, nodes #13508, #13509):
// survives standalone launchd SIGTERM/SIGKILL while OpenClaw is down or returning 503,
// because the platform already marked the WebSocket frame delivered on write.
import { mkdirSync, readFileSync, renameSync, unlinkSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

import { clientKey } from "../shared/client-key.ts";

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

/** A key an HTTP header carries as it is. */
const HEADER_KEY = /^[\x21-\x7e]{1,200}$/;

/**
 * The key of a stored item. One a former build laid stays the item's own on every repeat: the hook
 * may have taken the item under it already, and a new key would deliver it twice; it is a random
 * retry key to a local hook, not a database id. An item with no key was never sent under one: it
 * gets a key of the agreed form (#15410), and the caller saves it before the first send.
 */
function keyOf(stored: unknown): string {
  if (stored === undefined || stored === null || stored === "") return clientKey();
  if (typeof stored === "string" && HEADER_KEY.test(stored)) return stored;
  throw new Error("invalid_outbox_key");
}

/** The items on disk; a file that cannot be read as an outbox is kept and said aloud, not emptied. */
export function loadOutbox(path: string): OutboxRecord[] {
  try {
    const parsed: unknown = JSON.parse(readFileSync(path, "utf8"));
    if (!Array.isArray(parsed)) throw new Error("invalid_outbox");
    return parsed.map((x: unknown) => {
      const r = x as Partial<OutboxRecord> | null;
      if (
        !r ||
        typeof r.message !== "string" ||
        !Array.isArray(r.keys) ||
        !r.keys.every((k) => typeof k === "string")
      )
        throw new Error("invalid_outbox_item");
      return { message: r.message, keys: r.keys, idempotencyKey: keyOf(r.idempotencyKey) };
    });
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw new Error("outbox_unreadable", { cause: e });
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
