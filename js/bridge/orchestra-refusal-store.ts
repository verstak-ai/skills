// Refusals confirmed by the API survive a daemon handover (graph @nks/nks-dev, node #13086).
import { randomUUID } from "node:crypto";
import {
  closeSync,
  fsyncSync,
  mkdirSync,
  openSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmdirSync,
  statSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";

import { seamRunDir } from "../shared/seam-entrance.ts";
import { readBirth } from "./orchestra-proc-tree.ts";
import { log } from "./streams.ts";

type Entry = { code: string; at: number; entryId?: number };
const MAX_AGE = 30 * 24 * 60 * 60 * 1000;
const MAX_ENTRIES = 10000;
const file = (authDir: string): string => join(seamRunDir(authDir), "orchestra-refusals.json");
const pending = new Map<string, Record<string, Entry>>();
const checking = new Set<string>();
let born: string | null = null;
void readBirth(process.pid).then((value) => {
  if ("born" in value) born = value.born;
});

function read(authDir: string): Record<string, Entry> {
  try {
    const data: unknown = JSON.parse(readFileSync(file(authDir), "utf8"));
    if (!data || typeof data !== "object" || Array.isArray(data)) throw new Error("invalid");
    const cutoff = Date.now() - MAX_AGE;
    return Object.fromEntries(
      Object.entries(data).filter(
        ([, value]) =>
          value &&
          typeof value === "object" &&
          typeof value.code === "string" &&
          typeof value.at === "number" &&
          value.at >= cutoff,
      ),
    ) as Record<string, Entry>;
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return {};
    log(`orchestra refusal registry unreadable; treating it as empty: ${String(e)}`);
    return {};
  }
}

export const namedRefusals = (authDir: string): Record<string, Entry> => ({
  ...read(authDir),
  ...pending.get(authDir),
});

export function rememberRefusal(
  authDir: string,
  key: string,
  code: string,
  entryId?: number,
): void {
  const rows = pending.get(authDir) ?? {};
  rows[key] = { code, at: Date.now(), ...(entryId === undefined ? {} : { entryId }) };
  pending.set(authDir, rows);
  flushRefusals(authDir);
}

/** One non-blocking lock attempt; failures leave receipts in memory for the next tact. */
export function flushRefusals(authDir: string): boolean {
  const rows = pending.get(authDir);
  if (!rows || !Object.keys(rows).length) return true;
  const dir = seamRunDir(authDir);
  const lock = join(dir, "orchestra-refusals.lock");
  try {
    mkdirSync(dir, { recursive: true, mode: 0o700 });
    try {
      mkdirSync(lock, { mode: 0o700 });
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== "EEXIST") throw e;
      inspectLock(lock);
      return false;
    }
    try {
      writeFileSync(join(lock, "owner.json"), JSON.stringify({ pid: process.pid, born }), {
        mode: 0o600,
      });
      writeLocked(authDir, rows);
      pending.delete(authDir);
      return true;
    } finally {
      try {
        unlinkSync(join(lock, "owner.json"));
      } catch {}
      rmdirSync(lock);
    }
  } catch (e) {
    log(`orchestra refusal registry write deferred: ${String(e)}`);
    return false;
  }
}

/** Unknown process identity is not proof of death; old unidentifiable locks have a time cap. */
function inspectLock(lock: string): void {
  let owner: { pid?: unknown; born?: unknown };
  let stamp: ReturnType<typeof statSync>;
  try {
    stamp = statSync(lock);
    const value: unknown = JSON.parse(readFileSync(join(lock, "owner.json"), "utf8"));
    if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("invalid");
    owner = value as typeof owner;
  } catch {
    expireUnknownLock(lock);
    return;
  }
  if (typeof owner.pid !== "number" || typeof owner.born !== "string") {
    expireUnknownLock(lock);
    return;
  }
  if (checking.has(lock)) return;
  checking.add(lock);
  void readBirth(owner.pid)
    .then((actual) => {
      if ("unread" in actual) {
        expireUnknownLock(lock);
        return;
      }
      if (!("gone" in actual) && !("born" in actual && actual.born !== owner.born)) return;
      try {
        const now = statSync(lock);
        if (now.ino !== stamp.ino || now.dev !== stamp.dev) return;
        const current = JSON.parse(readFileSync(join(lock, "owner.json"), "utf8")) as typeof owner;
        if (current.pid !== owner.pid || current.born !== owner.born) return;
        unlinkSync(join(lock, "owner.json"));
        rmdirSync(lock);
      } catch {}
    })
    .finally(() => checking.delete(lock));
}

function expireUnknownLock(lock: string): void {
  try {
    const stamp = statSync(lock);
    if (Date.now() - stamp.mtimeMs <= 60_000) return;
    try {
      unlinkSync(join(lock, "owner.json"));
    } catch {}
    rmdirSync(lock);
  } catch {}
}

function writeLocked(authDir: string, additions: Record<string, Entry>): void {
  const rows = { ...read(authDir), ...additions };
  const kept = Object.fromEntries(
    Object.entries(rows)
      .sort((a, b) => b[1].at - a[1].at)
      .slice(0, MAX_ENTRIES),
  );
  const dir = seamRunDir(authDir);
  for (const name of readdirSync(dir)) {
    if (/^orchestra-refusals\.json\.[0-9a-f-]{36}\.tmp$/i.test(name)) unlinkSync(join(dir, name));
  }
  const tmp = `${file(authDir)}.${randomUUID()}.tmp`;
  const fd = openSync(tmp, "wx", 0o600);
  try {
    writeFileSync(fd, JSON.stringify(kept) + "\n");
    fsyncSync(fd);
  } finally {
    closeSync(fd);
  }
  try {
    renameSync(tmp, file(authDir));
  } catch (e) {
    unlinkSync(tmp);
    throw e;
  }
  if (process.platform !== "win32") {
    const directory = openSync(dir, "r");
    try {
      fsyncSync(directory);
    } finally {
      closeSync(directory);
    }
  }
}
