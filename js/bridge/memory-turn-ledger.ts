// Per-folder and per-session pending turn watermark ledger for deferred user-word memory sync
// (graph @nks/nks-dev: #12984 v6, #13031, #13135, #13137).
import * as fs from "node:fs";
import { join } from "node:path";

import { canonFolder } from "../shared/folderreg.ts";

export interface PendingTurnWatermark {
  fingerprint: string;
  snippet: string;
  createdAt: number;
  calledOracle: boolean;
  /** end of the previous turn (answered or closed) — the window of this turn opens after it (#13312) */
  openedAfter?: number;
  /** the human's person-said mark bound to this turn when it was recorded (turn-person.ts) */
  personAt?: number;
  answeredAt?: number;
}

type Sid = string | null | undefined;
const CLOSED_KEEP_MS = 7 * 24 * 3600_000;
const LOCK_WAIT = new Int32Array(new SharedArrayBuffer(4));
const ledgerPath = (authDir: string): string =>
  join(authDir, "oracle-sessions", "pending-turns.json");

export function withFileLock<T>(dir: string, lockPath: string, fn: () => T): T {
  let acquired = false;
  try {
    fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
    for (let i = 0; i < 40; i++) {
      try {
        fs.closeSync(fs.openSync(lockPath, "wx", 0o600));
        acquired = true;
        break;
      } catch {
        try {
          if (Date.now() - fs.statSync(lockPath).mtimeMs > 5_000) fs.unlinkSync(lockPath);
        } catch {}
        Atomics.wait(LOCK_WAIT, 0, 0, 2);
      }
    }
    return fn();
  } finally {
    if (acquired) {
      try {
        fs.unlinkSync(lockPath);
      } catch {}
    }
  }
}

const withPendingLock = <T>(authDir: string, fn: () => T): T =>
  withFileLock(join(authDir, "oracle-sessions"), `${ledgerPath(authDir)}.lock`, fn);

function isWatermark(v: unknown): v is PendingTurnWatermark {
  if (!v || typeof v !== "object" || Array.isArray(v)) return false;
  const o = v as Partial<PendingTurnWatermark>;
  return (
    typeof o.fingerprint === "string" &&
    typeof o.snippet === "string" &&
    typeof o.createdAt === "number" &&
    typeof o.calledOracle === "boolean"
  );
}
function loadMap(authDir: string): Record<string, PendingTurnWatermark> {
  try {
    const raw = (JSON.parse(fs.readFileSync(ledgerPath(authDir), "utf8")) as { turns?: unknown })
      ?.turns;
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
    return Object.fromEntries(
      Object.entries(raw).filter((e): e is [string, PendingTurnWatermark] => isWatermark(e[1])),
    );
  } catch {
    return {};
  }
}
/** When each ledger key's last turn was closed (consumed) — the next turn's window opens after it. */
function loadClosed(authDir: string): Record<string, number> {
  try {
    const raw = (JSON.parse(fs.readFileSync(ledgerPath(authDir), "utf8")) as { closed?: unknown })
      ?.closed;
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
    return Object.fromEntries(
      Object.entries(raw).filter((e): e is [string, number] => typeof e[1] === "number"),
    );
  } catch {
    return {};
  }
}
function saveMap(
  authDir: string,
  turns: Record<string, PendingTurnWatermark>,
  closed: Record<string, number> = loadClosed(authDir),
): void {
  try {
    const dest = ledgerPath(authDir);
    const tmp = `${dest}.tmp-${process.pid}-${Math.random().toString(36).slice(2, 8)}`;
    const since = Date.now() - CLOSED_KEEP_MS;
    const kept = Object.fromEntries(Object.entries(closed).filter(([, at]) => at > since));
    fs.writeFileSync(tmp, `${JSON.stringify({ turns, closed: kept }, null, 2)}\n`, {
      mode: 0o600,
    });
    fs.renameSync(tmp, dest);
  } catch {}
}
const ledgerKey = (cwd: string, sid?: Sid): string =>
  sid?.trim() ? `${canonFolder(cwd)}::${sid.trim()}` : canonFolder(cwd);
function resolveOracleKey(
  turns: Record<string, PendingTurnWatermark>,
  cwd: string,
  sessionId?: Sid,
): string | null {
  const folder = canonFolder(cwd);
  const sid = sessionId?.trim();
  if (!sid) return turns[folder] ? folder : null;
  const exact = `${folder}::${sid}`;
  if (turns[exact]) return exact;
  const hasScoped = Object.keys(turns).some((k) => k.startsWith(`${folder}::`));
  return !hasScoped && turns[folder] ? folder : null;
}

export function swapPendingTurnWatermark(
  authDir: string,
  cwd: string,
  next: { fingerprint: string; snippet: string },
  sid?: Sid,
  bindMark?: (openedAfter: number | undefined) => number | undefined,
): PendingTurnWatermark | null {
  if (!authDir || !cwd) return null;
  return withPendingLock(authDir, () => {
    const key = ledgerKey(cwd, sid);
    const turns = loadMap(authDir);
    const closed = loadClosed(authDir);
    const prev = turns[key] ?? null;
    const openedAfter = prev
      ? Math.max(prev.createdAt, prev.personAt ?? -Infinity, prev.answeredAt ?? -Infinity)
      : closed[key];
    const personAt = bindMark?.(openedAfter);
    turns[key] = {
      ...next,
      createdAt: Date.now(),
      calledOracle: false,
      ...(openedAfter !== undefined ? { openedAfter } : {}),
      ...(personAt !== undefined ? { personAt } : {}),
    };
    delete closed[key];
    saveMap(authDir, turns, closed);
    return prev && !prev.calledOracle ? prev : null;
  });
}

export const peekPendingTurn = (a: string, c: string, sid?: Sid): PendingTurnWatermark | null =>
  !a || !c ? null : (loadMap(a)[ledgerKey(c, sid)] ?? null);
export function peekPendingTurnForOracle(
  a: string,
  c: string,
  sid?: Sid,
): PendingTurnWatermark | null {
  if (!a || !c) return null;
  const turns = loadMap(a);
  const key = resolveOracleKey(turns, c, sid);
  return key ? (turns[key] ?? null) : null;
}
export function markPendingTurnAnswered(authDir: string, cwd: string, sid?: Sid): void {
  if (!authDir || !cwd) return;
  withPendingLock(authDir, () => {
    const turns = loadMap(authDir);
    const key = resolveOracleKey(turns, cwd, sid);
    const cur = key ? turns[key] : undefined;
    if (!key || !cur || cur.calledOracle) return;
    turns[key] = { ...cur, calledOracle: true, answeredAt: Date.now() };
    saveMap(authDir, turns);
  });
}

export function consumePendingTurn(
  authDir: string,
  cwd: string,
  sid?: Sid,
): PendingTurnWatermark | null {
  if (!authDir || !cwd) return null;
  return withPendingLock(authDir, () => {
    const key = ledgerKey(cwd, sid);
    const turns = loadMap(authDir);
    const cur = turns[key] ?? null;
    if (!cur) return null;
    delete turns[key];
    saveMap(authDir, turns, { ...loadClosed(authDir), [key]: Date.now() });
    return cur;
  });
}
