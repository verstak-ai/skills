// Minimal socket path calculation shared by thin standalone hook bundles without pulling lockfile or spawn helpers.
import { createHash, randomBytes } from "node:crypto";
import { linkSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

import { RUNTIME_PREFIX } from "../delivery/product.ts";

/** Short private socket directory, for when the path under the grant directory does not fit. */
export const shortSocketDir = (): string =>
  join(
    "/tmp",
    `${RUNTIME_PREFIX}-${typeof process.getuid === "function" ? process.getuid() : "u"}`,
  );

/** Daemon key — the grant directory: one daemon per grant. */
export const seamKey = (authDir: string): string =>
  createHash("sha256").update(resolve(authDir)).digest("hex").slice(0, 16);

/** Private seam directory: locks, the random pipe-name part, the socket (if the path is short). */
export const seamRunDir = (authDir: string): string => join(resolve(authDir), "run");

const SUN_PATH_MAX = 103;

export function pipeNonce(authDir: string, create = true): string {
  const run = seamRunDir(authDir);
  const file = join(run, "pipe");
  if (!create) return readFileSync(file, "utf8").trim();
  mkdirSync(run, { recursive: true, mode: 0o700 });
  const tmp = `${file}.${process.pid}-${randomBytes(6).toString("hex")}`;
  try {
    writeFileSync(tmp, randomBytes(16).toString("hex"), { mode: 0o600 });
    linkSync(tmp, file);
  } catch {
  } finally {
    try {
      unlinkSync(tmp);
    } catch {}
  }
  for (let i = 0; i < 50; i++) {
    const word = readFileSync(file, "utf8").trim();
    if (word) return word;
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 20);
  }
  throw new Error(`${file} stays empty — the pipe name is unknown`);
}

/** Local entrance; create=false reads the Windows pipe name without creating it. */
export function seamSocketPath(authDir: string, create = true): string {
  const key = seamKey(authDir);
  if (process.platform === "win32")
    return `\\\\.\\pipe\\${RUNTIME_PREFIX}-daemon-${key}-${pipeNonce(authDir, create)}`;
  const inRun = join(seamRunDir(authDir), "daemon.sock");
  if (Buffer.byteLength(inRun) <= SUN_PATH_MAX) return inRun;
  return join(shortSocketDir(), `daemon-${key}.sock`);
}
