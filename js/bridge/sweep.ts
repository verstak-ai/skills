// Sweeping dead standing keys before the bridge lays its own (see hold.ts).
import { existsSync, readdirSync, readFileSync, statSync, unlinkSync } from "node:fs";
import { connect as connectLocal } from "node:net";
import { basename, join } from "node:path";

import { seenFilePathOf, socketPathOf, standingsDirOf } from "../shared/standings.ts";
import { HOLD_RECORD_MAX_AGE_MS } from "./holdrecord.ts";

/**
 * A bridge killed without goodbye leaves `.key` and `.sock`, which mislead a watchdog
 * listing keys (to a socket nobody listens on, or to a "several standings" refusal);
 * before laying its own key, each other one is probed by one connect and removed if
 * nobody answers.
 */
/** Whether someone listens on a local standing socket: a live bridge holds it, a dead one left the file. */
export function localSocketAlive(sock: string): Promise<boolean> {
  return new Promise((resolve) => {
    if (process.platform !== "win32" && !existsSync(sock)) return resolve(false);
    const probe = connectLocal(sock);
    const done = (v: boolean): void => {
      probe.destroy();
      resolve(v);
    };
    probe.once("connect", () => done(true));
    probe.once("error", () => done(false));
    probe.setTimeout(1000, () => done(false));
  });
}

/**
 * How long the given-memory (.seen) of an unheld server seat lives: it outlives the
 * bridge because the platform replays the seat's queue the next day too (#5831), but
 * not forever, or the directory would keep a file for every name.
 */
const SEEN_FILE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

export function sweepStale(authDir: string, mine: string): void {
  const dir = standingsDirOf(authDir);
  if (!existsSync(dir)) return;
  let entries: string[];
  try {
    entries = readdirSync(dir);
  } catch {
    return;
  }
  const entrySet = new Set(entries);
  const now = Date.now();
  // A server seat's memory is `<key hash>.<origin hash>.seen`, a seatless standing's `<key hash>.seen`.
  const mineHash = basename(seenFilePathOf(authDir, mine), ".seen");
  const hasKey = (keyHash: string): boolean => entrySet.has(`${keyHash}.key`);
  const hasHold = (keyHash: string): boolean => entrySet.has(`${keyHash}.hold`);
  const dropIfOlder = (f: string, maxAgeMs: number): void => {
    const p = join(dir, f);
    try {
      if (now - statSync(p).mtimeMs > maxAgeMs) unlinkSync(p);
    } catch {}
  };
  for (const f of entries) {
    if (f.endsWith(".seen")) {
      const [keyHash, serverHash] = f.split(".");
      if (keyHash === mineHash || hasKey(keyHash)) continue;
      const p = join(dir, f);
      try {
        // Without a server the memory lives with the bridge: no key, no bridge.
        if (serverHash === "seen" || now - statSync(p).mtimeMs > SEEN_FILE_MAX_AGE_MS) {
          unlinkSync(p);
          entrySet.delete(f);
        }
      } catch {}
    } else if (
      f.endsWith(".seen.graph-retirements.json") ||
      f.endsWith(".context-gate.json") ||
      f.endsWith(".confirmed")
    ) {
      // Pending retirements and context-gate marks share the seven-day unheld-seat lifetime (#9904, #15067).
      const keyHash = f.split(".")[0];
      if (keyHash === mineHash || hasKey(keyHash)) continue;
      dropIfOlder(f, SEEN_FILE_MAX_AGE_MS);
    } else if (f.endsWith(".base")) {
      // Seat base files outlive a hold record for re-stands, but not unheld past seven days (#15067).
      const keyHash = basename(f, ".base");
      if (keyHash === mineHash || hasKey(keyHash) || hasHold(keyHash)) continue;
      dropIfOlder(f, SEEN_FILE_MAX_AGE_MS);
    } else if (f.endsWith(".hints")) {
      // Hints files belong to a held seat's generation; orphan ones expire with hold records (#15067).
      const keyHash = f.split(".")[0];
      if (keyHash === mineHash || hasKey(keyHash) || hasHold(keyHash)) continue;
      dropIfOlder(f, HOLD_RECORD_MAX_AGE_MS);
    } else if (f.endsWith(".hold")) {
      // Hold records past the seat's idle limit are dead at the platform. A record whose key
      // lies beside is held: its age counts from its socket's departure (holdkeep.ts, #6649);
      // a dead key there is removed by the probe below.
      if (hasKey(basename(f, ".hold"))) continue;
      try {
        const rec = JSON.parse(readFileSync(join(dir, f), "utf8")) as { at?: number };
        if (typeof rec.at !== "number" || now - rec.at > HOLD_RECORD_MAX_AGE_MS)
          unlinkSync(join(dir, f));
      } catch {
        try {
          unlinkSync(join(dir, f));
        } catch {}
      }
    } else if (f.endsWith(".spool")) {
      // A handover spool nobody replayed lives no longer than a hold record (#6586).
      dropIfOlder(f, HOLD_RECORD_MAX_AGE_MS);
    }
  }
  // A seat's asks memory (.asks, askdisk.ts) lives with its .seen (checked after .seen removal).
  for (const f of entries) {
    if (!f.endsWith(".asks")) continue;
    const keyHash = f.split(".")[0];
    if (keyHash === mineHash || hasKey(keyHash)) continue;
    if (entrySet.has(`${basename(f, ".asks")}.seen`)) continue;
    try {
      unlinkSync(join(dir, f));
    } catch {}
  }
  // Root authDir GC: stale opencode marker files past 7 days (#15067).
  const OPENCODE_MARKER_RE = /^opencode-(?:ended|stopped|lost|stopped-input)\..+\.json$/;
  try {
    for (const f of readdirSync(authDir)) {
      if (!OPENCODE_MARKER_RE.test(f)) continue;
      const p = join(authDir, f);
      try {
        if (now - statSync(p).mtimeMs > SEEN_FILE_MAX_AGE_MS) unlinkSync(p);
      } catch {}
    }
  } catch {}
  if (process.platform === "win32") return;
  for (const f of entries) {
    if (!f.endsWith(".key")) continue;
    const keyFile = join(dir, f);
    let key: string;
    try {
      key = readFileSync(keyFile, "utf8").trim();
    } catch {
      continue;
    }
    if (!key || key === mine) continue;
    const sock = socketPathOf(authDir, key);
    // A server seat's memory stays (another bridge may bring the seat back); a seatless one goes.
    const drop = (): void => {
      for (const p of [keyFile, sock, seenFilePathOf(authDir, key)]) {
        try {
          unlinkSync(p);
        } catch {}
      }
    };
    if (!existsSync(sock)) {
      drop();
      continue;
    }
    const probe = connectLocal(sock);
    probe.once("connect", () => probe.destroy());
    probe.once("error", drop);
    probe.setTimeout(1000, () => probe.destroy());
  }
}
