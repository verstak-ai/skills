import {
  closeSync,
  mkdirSync,
  openSync,
  readFileSync,
  renameSync,
  statSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

import { envName, HOME_DIR } from "../delivery/product.ts";

const cache = new Map<string, string>();
const auth = (dir?: string) =>
  dir ?? (process.env[envName("BRIDGE_AUTH_DIR")]?.trim() || join(homedir(), HOME_DIR));
const file = (dir?: string) => join(auth(dir), "run", "session-caps.json");
function read(dir?: string): Record<string, string> {
  try {
    const data: unknown = JSON.parse(readFileSync(file(dir), "utf8"));
    if (!data || typeof data !== "object" || Array.isArray(data)) return {};
    return Object.fromEntries(Object.entries(data).filter(([, v]) => typeof v === "string"));
  } catch {
    return {};
  }
}
export function latchSessionCapabilities(id: string, caps: string, dir?: string): void {
  const key = `${file(dir)}:${id}`;
  cache.set(key, caps);
  const target = file(dir);
  const lock = `${target}.lock`;
  const token = `${process.pid}:${Date.now()}:${Math.random()}`;
  let locked = false;
  try {
    mkdirSync(join(auth(dir), "run"), { recursive: true, mode: 0o700 });
    const deadline = Date.now() + 5000;
    while (!locked) {
      try {
        const fd = openSync(lock, "wx", 0o600);
        try {
          writeFileSync(fd, token);
        } finally {
          closeSync(fd);
        }
        locked = true;
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
        try {
          const age = Date.now() - statSync(lock).mtimeMs;
          const pid = Number(readFileSync(lock, "utf8").split(":")[0]);
          let dead = !pid;
          if (pid) {
            try {
              process.kill(pid, 0);
            } catch (e) {
              dead = (e as NodeJS.ErrnoException).code === "ESRCH";
            }
          }
          if (age > 30000 || (age > 2000 && dead)) unlinkSync(lock);
        } catch {
          // Another process removed the lock.
        }
        if (Date.now() >= deadline) throw error;
        Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 10);
      }
    }
    const entries = read(dir);
    delete entries[id];
    entries[id] = caps;
    const tmp = `${target}.${process.pid}.${Date.now()}.tmp`;
    writeFileSync(tmp, JSON.stringify(Object.fromEntries(Object.entries(entries).slice(-200))), {
      mode: 0o600,
    });
    renameSync(tmp, target);
  } catch {
    // Keep the process-local value when persistence is unavailable.
  } finally {
    if (locked) {
      try {
        if (readFileSync(lock, "utf8") === token) unlinkSync(lock);
      } catch {
        // Persistence remains best-effort.
      }
    }
  }
}
export function resolveSessionCapabilities(
  id: string | undefined,
  fallback: () => string | undefined,
  dir?: string,
  opts: { isStart: boolean } = { isStart: false },
): string | undefined {
  if (!id?.trim()) return fallback();
  if (opts.isStart) {
    const caps = fallback();
    latchSessionCapabilities(id, caps ?? "raw", dir);
    return caps;
  }
  const value = cache.get(`${file(dir)}:${id}`) ?? read(dir)[id];
  if (value) return value === "raw" ? undefined : value;
  const caps = fallback();
  latchSessionCapabilities(id, caps ?? "raw", dir);
  return caps;
}
