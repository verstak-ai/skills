// (graph @nks/nks-dev, node #15410) A retry key is on disk before the first send, and every process of
// the home that repeats the operation reads the same one. An operation may be made again once its
// outcome is known, so its keys lie in numbered slots: `<name>` (slot 0), `<name>.1`, `<name>.2`…,
// each published whole by link, and a key whose outcome came is marked by a file of its own,
// `<key>.ended`. Slots and marks only appear, none is moved, rewritten or removed: whatever a process
// saw stays true, wherever another one stops or dies.
import { createHash } from "node:crypto";
import { existsSync, linkSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { clientKey, isClientKey } from "../shared/client-key.ts";

const dirOf = (home: string): string => join(home, "operation-keys");
const endedAt = (home: string, key: string): string => join(dirOf(home), `${key}.ended`);
const codeOf = (e: unknown): string | undefined => (e as NodeJS.ErrnoException).code;

/** The key saved in the slot; null — nobody published it yet. */
function savedAt(path: string): string | null {
  let key: string;
  try {
    key = readFileSync(path, "utf8");
  } catch (e) {
    if (codeOf(e) === "ENOENT") return null;
    throw e;
  }
  if (!isClientKey(key)) throw new Error("invalid_saved_operation_key");
  return key;
}

/** Publish a fresh key in the empty slot, whole and once; null — another process was first. */
function publish(home: string, path: string): string | null {
  const key = clientKey();
  const tmp = join(dirOf(home), `.tmp-${key}`);
  writeFileSync(tmp, key, { flag: "wx", mode: 0o600, flush: true });
  try {
    linkSync(tmp, path);
    return key;
  } catch (e) {
    if (codeOf(e) !== "EEXIST") throw e;
    return null;
  } finally {
    unlinkSync(tmp);
  }
}

/**
 * The outcome of the operation sent under `key` is known: the next one of the same identity is
 * another, with its own key. A second, late answer to the same key marks what is marked already.
 */
export function endOperation(home: string, key: string): void {
  writeFileSync(endedAt(home, key), "", { mode: 0o600, flush: true });
}

/** The operation's key: the one under way, else a fresh one in the slot after the ended ones. */
export function operationKey(home: string, ...identity: unknown[]): string {
  mkdirSync(dirOf(home), { recursive: true, mode: 0o700 });
  const name = createHash("sha256").update(JSON.stringify(identity)).digest("base64url");
  for (let slot = 0; ; slot++) {
    const path = join(dirOf(home), slot ? `${name}.${slot}` : name);
    const key = savedAt(path) ?? publish(home, path) ?? savedAt(path);
    if (key && !existsSync(endedAt(home, key))) return key;
  }
}
