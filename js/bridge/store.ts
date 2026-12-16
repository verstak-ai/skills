import { createHash } from "node:crypto";
import {
  appendFileSync,
  mkdirSync,
  readFileSync,
  renameSync,
  statSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";

import { BUILD } from "./build.ts";
import { hasSettings, upstreamCapabilities } from "./capabilities.ts";
import { CFG } from "./config.ts";
import { foldInto } from "./journal-fold.ts";
import { type DownRecord, type GrantState, type Store, type Tokens } from "./types.ts";

const tokenListeners = new Set<(tokens: Tokens) => void>();

export function onTokensSaved(fn: (tokens: Tokens) => void): void {
  tokenListeners.add(fn);
}

export const b64url = (buf: Buffer | Uint8Array): string => Buffer.from(buf).toString("base64url");
export const sha256 = (s: string): Buffer => createHash("sha256").update(s).digest();
export const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

// ------------------------------------------------------------- token store

// One JSON file per server origin+path: { client, tokens, meta, updated_at }.
export function storePath(): string {
  const u = new URL(CFG.serverUrl);
  const h = b64url(sha256(u.origin + u.pathname)).slice(0, 10);
  return join(CFG.authDir, `${u.hostname}_${h}.json`);
}

export function loadStore(): Store {
  try {
    return JSON.parse(readFileSync(storePath(), "utf8")) as Store;
  } catch {
    return {};
  }
}

// Written whole to a neighbouring file and renamed over the old one. Dozens of
// local bridges read this store; a plain overwrite lets one of them read a
// half-written file, and a store that fails to parse reads as "no grant at
// all" — which is exactly the state that sends the human to a login screen.
export function saveStore(patch: Partial<Store>): Store {
  mkdirSync(CFG.authDir, { recursive: true, mode: 0o700 });
  const next: Store = {
    ...loadStore(),
    ...patch,
    server_url: CFG.serverUrl,
    updated_at: new Date().toISOString(),
  };
  const tmp = `${storePath()}.tmp-${process.pid}`;
  try {
    writeFileSync(tmp, JSON.stringify(next, null, 2), { mode: 0o600 });
    renameSync(tmp, storePath()); // atomic within the directory
  } catch (e) {
    try {
      unlinkSync(tmp);
    } catch {}
    throw e;
  }
  if (patch.tokens) {
    for (const fn of tokenListeners) fn(patch.tokens);
  }
  return next;
}

// The server's last answers to the handshake and to the tools list, next to the
// grant: a bridge started with the network down answers the harness with them
// instead of failing the handshake. Tokens never go in here.
export interface ServerCache {
  init?: unknown;
  tools?: unknown;
}

// Not a *.json name: the grant store is the one .json per server in the auth
// dir, and whoever looks for it (a probe, a doctor, a plugin watching for the
// grant) must not find the answers cache instead.
// One cache per capability set (#12111, #13212): a satellite's or narrow mediator's answers stay isolated.
export function serverCachePath(): string {
  const caps = upstreamCapabilities(true);
  const suffix = caps ? `.${caps.replace(/,/g, "-")}` : hasSettings() ? "" : ".graph-case";
  return storePath() + ".server-answers" + suffix;
}

export function loadServerCache(): ServerCache {
  try {
    return JSON.parse(readFileSync(serverCachePath(), "utf8")) as ServerCache;
  } catch {
    return {};
  }
}

export function saveServerCache(patch: ServerCache): void {
  try {
    mkdirSync(CFG.authDir, { recursive: true, mode: 0o700 });
    const tmp = `${serverCachePath()}.tmp-${process.pid}`;
    writeFileSync(tmp, JSON.stringify({ ...loadServerCache(), ...patch }), { mode: 0o600 });
    renameSync(tmp, serverCachePath());
  } catch {
    /* the cache is a convenience, not an obligation */
  }
}

// A short machine-wide record of what the grant has been doing. Its whole point
// is that the next surprise login can be explained after the fact: a bridge's
// stderr belongs to whichever harness happened to spawn it and is usually gone
// by the time anyone asks. Tokens never go in here.
export function grantLogPath(): string {
  return join(CFG.authDir, "grant.log");
}

export function grantLog(msg: string): void {
  appendJournal(grantLogPath(), msg);
}

/**
 * A journal past the limit starts over and the former one moves to `<journal>.1`: the
 * overflow falls on a noisy moment — a daemon change — and a journal erased whole
 * would lose exactly what is read after it.
 */
export function rotateJournal(path: string, max: number): void {
  try {
    if (statSync(path).size > max) renameSync(path, `${path}.1`);
  } catch {}
}

/**
 * A line in a machine journal beside the grant: time, pid, build; past 128 KB it moves to `.1`.
 * A line repeating in shape within a minute is counted, not written (journal-fold.ts).
 */
export function appendJournal(path: string, msg: string): void {
  try {
    const lines = foldInto(path, msg);
    if (!lines.length) return;
    mkdirSync(CFG.authDir, { recursive: true, mode: 0o700 });
    rotateJournal(path, 128_000);
    const at = `${new Date().toISOString()} pid=${process.pid} ${BUILD}`;
    appendFileSync(path, lines.map((l) => `${at} ${l}\n`).join(""), { mode: 0o600 });
  } catch {} // a log that cannot be written must never break the call
}

/** The standings' life journal — held/released/parked/resumed/evicted/dead (graph @nks/nks-dev, node #5140). */
export function standingsLogPath(): string {
  return join(CFG.authDir, "standings.log");
}

export function standingLog(msg: string): void {
  appendJournal(standingsLogPath(), msg);
}

// The machine's memory of a refused grant: since when, in whose words, and
// whether a human has already been asked and declined. Shared by every bridge,
// so one refusal is one question to the human, not one per process.
export function grantStatePath(): string {
  return storePath() + ".grant-state";
}

export function loadGrantState(): GrantState {
  try {
    return JSON.parse(readFileSync(grantStatePath(), "utf8")) as GrantState;
  } catch {
    return {};
  }
}

export function saveGrantState(patch: Partial<GrantState>): void {
  try {
    mkdirSync(CFG.authDir, { recursive: true, mode: 0o700 });
    const next = { ...loadGrantState(), ...patch };
    const tmp = `${grantStatePath()}.tmp-${process.pid}`;
    writeFileSync(tmp, JSON.stringify(next), { mode: 0o600 });
    renameSync(tmp, grantStatePath());
  } catch {}
}

export function clearGrantState(): void {
  try {
    unlinkSync(grantStatePath());
  } catch {}
}

// The machine's down window of the server (downwindow.ts): shared by every bridge on the
// grant directory, so one failure is one window, not one per process. A record that does
// not parse is no window — a call must never be refused by a broken file.
export function downPath(): string {
  return storePath() + ".down";
}

export function downProbeLockPath(): string {
  return storePath() + ".down.probe";
}

export function loadDown(): DownRecord | null {
  try {
    const rec = JSON.parse(readFileSync(downPath(), "utf8")) as DownRecord;
    return Number.isFinite(rec?.step) && Number.isFinite(rec?.notBefore) ? rec : null;
  } catch {
    return null;
  }
}

export function saveDown(rec: DownRecord): void {
  try {
    mkdirSync(CFG.authDir, { recursive: true, mode: 0o700 });
    const tmp = `${downPath()}.tmp-${process.pid}`;
    writeFileSync(tmp, JSON.stringify(rec), { mode: 0o600 });
    renameSync(tmp, downPath());
  } catch {} // a window that cannot be written is no window: the next knock goes out
}

export function clearDown(): void {
  try {
    unlinkSync(downPath());
  } catch {}
}
