// Local folder binding and onboarding-mute registry in the bridge's home directory
// (graph @nks/nks-dev, nodes #12877, #12885). Lets non-git or stealth folders bind to a
// graph, holon and steward role without leaving dotfiles in the workspace, and records
// per-folder or global opt-outs from the unattached startup invitation.
import { existsSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

import { COVER } from "../delivery/patterns/cover.ts";
import { authDirFromEnv } from "./standings.ts";

export interface FolderBindingData {
  graph?: string;
  repository?: string;
  subpath?: string;
  holon?: string;
  agent_role?: string;
  rituals?: string;
  experimental?: string;
}

interface RegistryStore {
  bindings?: Record<string, FolderBindingData>;
  muted?: Record<string, boolean>;
  muteAll?: boolean;
  migratedCover?: Record<string, { dropped: string[] }>;
}

export function canonFolder(dir: string): string {
  try {
    return realpathSync(dir);
  } catch {
    return resolve(dir);
  }
}

function registryPath(authDir = authDirFromEnv(), file = COVER.registryFile): string {
  return join(authDir, file);
}

function loadStore(authDir = authDirFromEnv(), file = COVER.registryFile): RegistryStore {
  const path = registryPath(authDir, file);
  if (!existsSync(path)) return {};
  try {
    const parsed: unknown = JSON.parse(readFileSync(path, "utf8"));
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as RegistryStore)
      : {};
  } catch {
    return {};
  }
}

function saveStore(
  store: RegistryStore,
  authDir = authDirFromEnv(),
  file = COVER.registryFile,
): void {
  const path = registryPath(authDir, file);
  mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
  writeFileSync(path, `${JSON.stringify(store, null, 2)}\n`, { mode: 0o600 });
}

export function readRegistryBinding(
  dir: string,
  authDir = authDirFromEnv(),
  file = COVER.registryFile,
): FolderBindingData | null {
  const key = canonFolder(dir);
  const hit = loadStore(authDir, file).bindings?.[key];
  return hit && typeof hit === "object" ? { ...hit } : null;
}

export function writeRegistryBinding(
  dir: string,
  data: FolderBindingData,
  authDir = authDirFromEnv(),
  file = COVER.registryFile,
): void {
  const store = loadStore(authDir, file);
  const key = canonFolder(dir);
  store.bindings = { ...(store.bindings ?? {}), [key]: { ...data } };
  saveStore(store, authDir, file);
}

export function isOnboardMuted(
  dir: string,
  authDir = authDirFromEnv(),
  file = COVER.registryFile,
): boolean {
  const store = loadStore(authDir, file);
  if (store.muteAll === true) return true;
  const muted = store.muted;
  if (!muted) return false;
  let at = canonFolder(dir);
  for (;;) {
    if (muted[at] === true) return true;
    const up = dirname(at);
    if (up === at) return false;
    at = up;
  }
}

export function setOnboardMuted(
  dir: string | null,
  muted: boolean,
  authDir = authDirFromEnv(),
  file = COVER.registryFile,
): void {
  const store = loadStore(authDir, file);
  if (dir === null) {
    store.muteAll = muted;
  } else {
    const key = canonFolder(dir);
    const next = { ...(store.muted ?? {}) };
    if (muted) next[key] = true;
    else delete next[key];
    store.muted = next;
  }
  saveStore(store, authDir, file);
}

export function recordCoverMigrationNotice(
  dir: string,
  dropped: string[],
  authDir = authDirFromEnv(),
  file = COVER.registryFile,
): void {
  const store = loadStore(authDir, file);
  store.migratedCover = { ...(store.migratedCover ?? {}), [canonFolder(dir)]: { dropped } };
  saveStore(store, authDir, file);
}

export function consumeCoverMigrationNotice(
  dir: string,
  authDir = authDirFromEnv(),
  file = COVER.registryFile,
): { dropped: string[] } | null {
  const store = loadStore(authDir, file);
  const key = canonFolder(dir);
  const hit = store.migratedCover?.[key];
  if (!hit) return null;
  const next = { ...(store.migratedCover ?? {}) };
  delete next[key];
  store.migratedCover = Object.keys(next).length ? next : undefined;
  saveStore(store, authDir, file);
  return { dropped: Array.isArray(hit.dropped) ? hit.dropped : [] };
}
