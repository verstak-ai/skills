// The hold record on disk (graph @nks/nks-dev, node #5061): a restarted bridge returns the
// place by name instead of rotating it with connect, so address, hooks and queue stay the
// same. The secret lies 0600 beside the standing key, like the grant; revoke and a dead
// token erase it (hold.ts).
import { mkdirSync, readdirSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

import { channelTokenOf } from "../shared/api/channel.ts";
import { currentScope, envOf, scoped } from "../shared/scope.ts";
import { HARNESS_SESSION_ENV } from "../shared/seam.ts";
import type { SpawnedFor } from "../shared/spawned-for.ts";
import { baseFilePathOf, HOLD_RECORD_MAX_AGE_MS, holdFilePathOf } from "../shared/standings.ts";
import { channelSessionOf } from "./channelnamed.ts";
import { CFG } from "./config.ts";
import { sameConversation, type Talk, talkOver } from "./conversation.ts";
import { writeOwned } from "./doorfiles.ts";
import { log } from "./streams.ts";

const holdFilePathFor = (key: string): string => holdFilePathOf(CFG.authDir, key);

/** Standing key from its three names, in the same form as keyFor in hold.ts. */
export function keyOf(realm: string, karta: string | number, name: string): string {
  return `${name || "_"}--${karta}--${realm}`.replace(/[^A-Za-z0-9._-]+/g, "_").slice(0, 120);
}

export interface HoldRecord extends Talk {
  binding?: { realm: string; standing_seq: number; channel_seq: number; holder_gen: number };
  realm: string;
  karta: string | number;
  name: string;
  url: string;
  statusUrl: string | null;
  /** busy text published from this place; returns with it */
  status?: string;
  person_said_at?: string;
  /** the last human mark the server accepted for this seat (personmark.ts): an unchanged one is not sent again */
  person_said_accepted?: string;
  /** the last human mark the server refused (personmark.ts): never sent again, by a successor neither */
  person_said_refused?: string;
  /** the server took person_tracked=true for this seat (personmark.ts): not sent again, by a successor neither */
  person_tracked?: boolean;
  /** harness session dir the place was taken from (stand cwd): a restarted bridge finds its place by it (#5140) */
  cwd?: string;
  /** harness whose bridge took the place (handshake clientInfo.name): a cwd resume does not cross harnesses */
  client?: string;
  /** standing key as printed in the bridge block; resume by key is more precise than by cwd */
  key?: string;
  /** harness session that stood on the place (OpenCode plugin session id): a cwd resume returns it only to that session (#6017) */
  session?: string;
  /** Harness session named to this record's channel (#14726). */
  channel_session?: string;
  /** released by the holder's leave: neither watchdog nor cwd/key resume raise it, only stand by name */
  left?: boolean;
  /** written at (epoch ms), rewritten also when a session leaves with a live socket (#6649); a socketless place lives six hours at the platform */
  at?: number;
  /** cases a satellite entered; written only by its pause for a plugin reload (suspend.ts) */
  cases?: { realm?: string; room: string }[];
  /** Satellite pause only. Older records leave the parent unknown (#15127). */
  satelliteParent?: { address: string; id: string };
  /** place base: the name the bridge derived this beside place from (`name.N`); the primary's own name (#6706) */
  base?: string;
  /** The launch pair the seat was stood for (#12863): another launch never returns it from disk. */
  spawned_for?: SpawnedFor;
  /** Root's service seat (#7972): only a service stand sets it; an explicit stand clears it. */
  provisional?: boolean;
  /**
   * When a session last stood on this place (epoch ms): set by a take (stand, connect, register),
   * kept by a return, a pause and a refresh. The era of the seat — which of a session's seats is
   * its latest (case №954); `at` only says the record is alive.
   */
  stoodAt?: number;
  /**
   * Keys of earlier builds' records of this seat, whose graph was written as rN or a bare slug
   * (holdcanon.ts); one key as a string, several as a list.
   */
  formerKey?: string | string[];
  /** The MCP server the record was written under: only its own server's api is read by it (realmapi.ts). */
  server?: string;
}

/** A record's earlier keys, its own key aside. */
export function formerKeysIn(rec: HoldRecord | null | undefined, key = ""): string[] {
  const f = rec?.formerKey;
  const all = Array.isArray(f) ? f : f ? [f] : [];
  return [...new Set(all.filter((k) => typeof k === "string" && k && k !== key))];
}

export { HOLD_RECORD_MAX_AGE_MS };

/** The era of a record: when the session stood on the place; an older build's record — its `at`. */
export const eraOf = (r: Pick<HoldRecord, "stoodAt" | "at">): number => r.stoodAt ?? r.at ?? 0;

/** Places this bridge took and when (hold.ts take, resume.ts return): the record carries it. */
const S = scoped(() => new Map<string, number>());
export function noteStoodAt(key: string, at: number | undefined): void {
  if (typeof at === "number") S.set(key, at);
}

/**
 * The harness session of this bridge, named by the plugin in its resume and check methods
 * (resume.ts), by dsh's root seating in its stand call (standdelivery.ts), or by the harness that raised
 * the bridge for one session in its environment (pi's session_start, #12751).
 */
const H = scoped(() => ({ session: null as string | null }));
export function noteHarnessSession(id: string | undefined): void {
  if (id) H.session = id;
}
export const sessionOfBridge = (): string | null =>
  H.session ?? (envOf(HARNESS_SESSION_ENV)?.trim() || null);

/** The record is this bridge's own: its harness session stood there, or its conversation did (#14878). */
export const ownRecord = (rec: HoldRecord): boolean => {
  const me = sessionOfBridge();
  return (!!me && rec.session === me) || sameConversation(rec, me);
};
const STARTED = Date.now().toString(36);
/**
 * The harness session this bridge names to the platform for its seats: in the dispatcher's
 * subscribe and in the end event, which ends only that session's seats (case №6388). One place.
 * A harness that names none (Claude Code without hooks, plain stdio) — the bridge names its run
 * itself: the daemon session's id, a full bridge's process; so every seat is bound to a session.
 */
export const channelSession = (): string => {
  const named = sessionOfBridge();
  if (named && named.length <= 128) return named;
  const s = currentScope();
  return s.origin ? s.id : `p${process.pid}-${STARTED}`;
};

function onDisk(key: string): HoldRecord | null {
  try {
    return JSON.parse(readFileSync(holdFilePathFor(key), "utf8")) as HoldRecord;
  } catch {
    return null;
  }
}

/**
 * Only the bridge that chose the place knows its base; names carry dots (`glm-5.3`), so it
 * cannot be guessed (#6706). It also lives in a separate file beside the hold record, which
 * eviction and a dead token erase; the base does not age, so a new take of the place (or a
 * restarted bridge) reads it from there.
 */
const B = scoped(() => new Map<string, string>());
export function noteSeatBase(key: string, base: string): void {
  B.set(key, base);
  if (CFG.satellite) return;
  try {
    const path = baseFilePathOf(CFG.authDir, key);
    mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
    writeFileSync(path, base + "\n", { mode: 0o600 });
  } catch (e) {
    log(`seat base not written: ${(e as Error).message}`);
  }
}
const baseOnDisk = (key: string): string | null => {
  try {
    return readFileSync(baseFilePathOf(CFG.authDir, key), "utf8").trim() || null;
  } catch {
    return null;
  }
};
/**
 * Place base: remembered by this bridge, else written by whoever chose the place before
 * (hold record of any age, then the base file) and remembered; null if unknown.
 */
export function seatBaseOf(key: string): string | null {
  const known = B.get(key);
  if (known) return known;
  const base = readHoldRecord(key, true)?.base ?? baseOnDisk(key);
  if (base) B.set(key, base);
  return base ?? null;
}

/**
 * The session in the record is one named to THIS bridge process (or passed explicitly):
 * a bridge without a named session does not inherit one from disk (#6017) — except a record
 * of the same url: the seat goes on (return from disk, busyness, mark) and the session that
 * stood on it is not erased (#6702).
 * `left` persists from disk until a new hold says `left: false`.
 */
export function writeHoldRecord(
  key: string,
  rec: HoldRecord,
  paused = false,
  at = Date.now(),
): void {
  // A satellite's place lives for the run (satellite.ts); only a plugin-reload pause restores it from disk
  // (suspend.ts): `paused` — the pause, the return after it and the held seat's refresh (holdkeep.ts).
  if (CFG.satellite && !paused) return;
  try {
    const was = onDisk(key);
    const session = H.session ?? rec.session ?? (was?.url === rec.url ? was.session : undefined);
    const ownChannel = channelSessionOf(channelTokenOf(rec.url) ?? "");
    const left = rec.left ?? was?.left === true;
    // Via rename: a reader in another process (sweep, resume, the plugin) never meets the file
    // truncated mid-write — the sweep erases an unreadable record.
    writeOwned(
      holdFilePathFor(key),
      JSON.stringify({
        ...rec,
        conversation: undefined,
        conversation_also: undefined,
        ...talkOver(rec.conversation ? rec : was?.url === rec.url ? was : null, session ?? null),
        session: session ?? undefined,
        // #5067: a new process never inherits channel_session from an existing .hold on disk.
        channel_session: ownChannel ?? (was?.url === rec.url ? undefined : rec.channel_session),
        left: left || undefined,
        provisional:
          rec.provisional ??
          (was?.url === rec.url && was.session === session ? was.provisional : undefined),
        base: B.get(key) ?? rec.base ?? was?.base ?? baseOnDisk(key) ?? undefined,
        stoodAt: S.get(key) ?? rec.stoodAt ?? was?.stoodAt,
        formerKey: rec.formerKey ?? was?.formerKey,
        person_said_at:
          rec.person_said_at ?? (was?.url === rec.url ? was.person_said_at : undefined),
        person_said_accepted:
          rec.person_said_accepted ?? (was?.url === rec.url ? was.person_said_accepted : undefined),
        person_said_refused:
          rec.person_said_refused ?? (was?.url === rec.url ? was.person_said_refused : undefined),
        person_tracked:
          rec.person_tracked ?? (was?.url === rec.url ? was.person_tracked : undefined),
        spawned_for: rec.spawned_for ?? (was?.url === rec.url ? was.spawned_for : undefined),
        binding: rec.binding ?? (was?.url === rec.url ? was.binding : undefined),
        server: CFG.serverUrl,
        at,
      }) + "\n",
    );
  } catch (e) {
    log(`hold record not written: ${(e as Error).message}`);
  }
}
/**
 * Restore the record as it was before a failed resume, old timestamp included: an attempt
 * without hello does not rejuvenate the place (#6137).
 */
export function restoreHoldRecord(key: string, rec: HoldRecord): void {
  if (CFG.satellite) return;
  try {
    writeOwned(holdFilePathFor(key), JSON.stringify(rec) + "\n");
  } catch (e) {
    log(`hold record not restored: ${(e as Error).message}`);
  }
}
/** The holder's generation alone, confirmed by the server for a return this process did not make
 * (resume-files.ts): the rest of the record stays another session's as it was. */
export function amendHoldRecord(key: string, holder_gen: number): void {
  const rec = onDisk(key);
  if (!rec?.binding) return;
  const next = { ...rec, binding: { ...rec.binding, holder_gen } };
  writeOwned(holdFilePathFor(key), JSON.stringify(next) + "\n");
}
/** Mark the place record left by the holder (leave) or clear the mark (return). */
export function markLeft(key: string, on: boolean): void {
  const r = readHoldRecord(key);
  if (r && (r.left === true) !== on) writeHoldRecord(key, { ...r, left: on });
}
/** The place record; an expired one is erased and not read, except by an `anyAge` read of its holder (holdkeep.ts). */
export function readHoldRecord(key: string, anyAge = false): HoldRecord | null {
  try {
    const r = JSON.parse(readFileSync(holdFilePathFor(key), "utf8")) as HoldRecord;
    if (!r || typeof r.url !== "string" || !r.realm || r.karta == null) return null;
    if (anyAge) return r;
    // No timestamp means unknown age: expired, as the sweep treats it.
    if (typeof r.at !== "number" || Date.now() - r.at > HOLD_RECORD_MAX_AGE_MS) {
      dropHoldRecord(key);
      return null;
    }
    return r;
  } catch {
    return null;
  }
}
/**
 * The key an earlier build gave this seat, its graph written as rN or a slug (holdcanon.ts):
 * that build's watchdog and thin bridge still know the seat by it.
 */
export function formerKeysOf(key: string): string[] {
  return formerKeysIn(readHoldRecord(key, true), key);
}

/** Hold records under this name for any role; the caller judges the graph. */
export const holdRecordsNamed = (name: string): HoldRecord[] =>
  holdRecordsWhere((r) => r.name === name);

/** The seat of this bridge's conversation in the graph and role — the one it stood on last — or null. */
export function conversationSeat(fits: (r: HoldRecord) => boolean = () => true): HoldRecord | null {
  const me = sessionOfBridge();
  const [last] = holdRecordsWhere((r) => !r.left && sameConversation(r, me) && fits(r))
    .filter((r) => readHoldRecord(keyOf(r.realm, r.karta, r.name)))
    .sort((a, b) => eraOf(b) - eraOf(a));
  return last ?? null;
}

/** Hold records on disk (any age) that pass the test. */
export function holdRecordsWhere(keep: (r: HoldRecord) => boolean): HoldRecord[] {
  const dir = dirname(holdFilePathFor("_"));
  try {
    return readdirSync(dir)
      .filter((f) => f.endsWith(".hold"))
      .map((f) => {
        try {
          return JSON.parse(readFileSync(join(dir, f), "utf8")) as HoldRecord;
        } catch {
          return null;
        }
      })
      .filter((r): r is HoldRecord => !!r && r.karta != null && keep(r));
  } catch {
    return [];
  }
}
/** Erase the record only if it is this holder's (same address); an evicting holder's record stays. */
export function dropOwnHoldRecord(key: string, url: string | null): void {
  const r = readHoldRecord(key, true);
  if (!r || !url || r.url === url) dropHoldRecord(key);
}
export function dropHoldRecord(key: string): void {
  try {
    unlinkSync(holdFilePathFor(key));
  } catch {}
}
