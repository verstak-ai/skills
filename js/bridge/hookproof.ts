// Proof that a harness's hooks reach this daemon (graph @nks/nks-dev, node #14597): the start of a
// session fires one before the seat is taken, so the start leaves the rules of a call to the call
// only where a hook will tell it. A harness that has shown none gets them with the start.
import type { SeamLifecycleHookRequest } from "../shared/seam.ts";

const KEPT = 512;
/** Harness process or named session → the folders its hooks spoke from. */
const seen = new Map<string, Set<string>>();

/** Antigravity names no process: its one plugin on the machine speaks for all its sessions. */
const processKey = (harness: string, pid: number): string =>
  harness === "antigravity" ? harness : `${harness}:${pid}`;
const sessionKey = (harness: string, session: string): string => `${harness}#${session}`;

export function noteHook(req: SeamLifecycleHookRequest): void {
  if (!req.stages) return;
  const agy = req.harness === "antigravity";
  const pids = agy ? [0] : (req.ancestors ?? []).filter(Number.isSafeInteger);
  const keys = pids.map((pid) => processKey(req.harness, pid));
  if (req.session_id && !agy) keys.push(sessionKey(req.harness, req.session_id));
  for (const key of keys) {
    const folders = seen.get(key) ?? new Set();
    if (req.cwd) {
      folders.delete(req.cwd); // the last named stands last
      folders.add(req.cwd);
    }
    seen.delete(key);
    seen.set(key, folders);
  }
  for (const old of seen.keys()) if (seen.size > KEPT) seen.delete(old);
}

/** A session of a harness: its process, and its own number where its calls name one (Codex). */
export interface Hooked {
  harness: string;
  pid: number;
  session: string | null;
}
/** Has a hook of this session, or of its harness process, come? */
export const hasHook = (h: Hooked): boolean =>
  seen.has(processKey(h.harness, h.pid)) ||
  (h.session !== null && seen.has(sessionKey(h.harness, h.session)));

/** The folder its hooks named; a process whose hooks named several — of many sessions — tells none. */
export function hookFolder(h: Hooked): string | null {
  if (h.harness === "antigravity") return null;
  const own = h.session ? seen.get(sessionKey(h.harness, h.session)) : undefined;
  if (own) return [...own].at(-1) ?? null;
  const all = seen.get(processKey(h.harness, h.pid));
  return all?.size === 1 ? [...all][0] : null;
}
