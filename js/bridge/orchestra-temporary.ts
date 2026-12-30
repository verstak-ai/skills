// A repository-less call owns only this one private directory (graph @nks/nks-dev, #8576).
import { randomUUID } from "node:crypto";
import {
  chmodSync,
  lstatSync,
  mkdirSync,
  readdirSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { isDeepStrictEqual } from "node:util";

import { COVER } from "../delivery/index.ts";
import { RUNTIME_PREFIX } from "../delivery/product.ts";
import { readRuns, type Run, runIdentity, runKey, writeRuns } from "./orchestra-runs.ts";

const root = () => realpathSync.native(process.platform === "win32" ? tmpdir() : "/tmp");
function identity(path: string) {
  const s = lstatSync(path, { bigint: true });
  if (!s.isDirectory() || realpathSync.native(path) !== path) throw new Error("temporary_changed");
  return { dev: String(s.dev), ino: String(s.ino), birth: String(s.birthtimeNs) };
}

export function temporaryMatches(key: string, r: Run): boolean {
  const t = r.tree;
  try {
    return (
      !!t?.temporary &&
      !r.repository &&
      key === runKey(r.realm, r.room, r.invite) &&
      t.realm === r.realm &&
      t.room === r.room &&
      t.invite === r.invite &&
      /^[a-f0-9-]{36}$/.test(t.operation) &&
      t.path === join(root(), `${RUNTIME_PREFIX}-${t.operation}`) &&
      r.worktree === t.path &&
      isDeepStrictEqual(identity(t.path), t.temporary)
    );
  } catch {
    return false;
  }
}

export function prepareTemporary(
  authDir: string,
  runs: Record<string, Run>,
  key: string,
): string | null {
  const r = runs[key];
  const operation = randomUUID();
  const path = join(root(), `${RUNTIME_PREFIX}-${operation}`);
  mkdirSync(path, { mode: 0o700 });
  try {
    const temporary = identity(path);
    writeFileSync(
      join(path, COVER.bindingFile),
      `graph: ${JSON.stringify(r.realm)}\nagent_role: ${r.karta}\n`,
      { flag: "wx", mode: 0o600 },
    );
    r.worktree = path;
    r.tree = {
      operation,
      path,
      temporary,
      realm: r.realm,
      room: r.room,
      invite: r.invite,
      source: "",
      commonDir: "",
      baseOID: "",
      state: "ready",
    };
    writeRuns(authDir, runs);
    return isDeepStrictEqual(readRuns(authDir)[key], r) ? null : "tree_intent_superseded";
  } catch {
    if (!r.tree) rmSync(path, { recursive: true });
    return "temporary_prepare_failed";
  }
}

// Only directories need write permission for unlink. Never chmod linked files or follow links.
function writableDirectories(path: string): void {
  const s = lstatSync(path);
  if (!s.isDirectory() || realpathSync.native(path) !== path) throw new Error("temporary_changed");
  if ((s.mode & 0o700) !== 0o700) chmodSync(path, 0o700);
  for (const entry of readdirSync(path, { withFileTypes: true }))
    if (entry.isDirectory()) writableDirectories(join(path, entry.name));
}

/** Called only after the same exit/seat checks as for a Git tree, or before any launch. */
export function removeTemporary(
  authDir: string,
  runs: Record<string, Run>,
  key: string,
): string | null {
  const r = runs[key];
  const t = r.tree;
  const latest = readRuns(authDir)[key];
  if (!t || !latest || runIdentity(latest) !== runIdentity(r) || !temporaryMatches(key, r))
    return "tree_identity_unverified";
  try {
    if (process.platform !== "win32") writableDirectories(t.path);
    rmSync(t.path, { recursive: true });
    t.state = "removed";
    delete t.why;
    writeRuns(authDir, runs);
    return null;
  } catch {
    return "tree_remove_unverified";
  }
}
