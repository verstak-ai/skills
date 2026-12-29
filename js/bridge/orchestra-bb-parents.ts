// Which bb thread called an agent (graph @nks/nks-dev, #14523): bb's list shows a raised thread
// under its caller's. The machine's own knowledge — it lies beside the run registry, survives the
// daemon and the caller's session, and never goes to the server. One rule over all of it: a doubt
// is a root thread, never another's parent. An address is held by one session after another, so
// it proves a caller only at the moment of the call:
//   asks    — an accepted invite by its own case, role and moment: the thread that made it;
//   holders — who held an address and when; a call with no ask of its own takes the holder of its
//             moment only when no other could be it within the clocks' margin;
//   calls   — the first tact that sees a call decides for good, "no thread known" included.
// Threads that are none are kept as null: a session outside bb is a holder and a caller too. A
// call leaves when its run row carries the parent (Run.bb_parent) or it is gone from its graph's
// queue; an ask when its call is decided; the rest after a week.
import { randomUUID } from "node:crypto";
import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { seamRunDir } from "../shared/seam-entrance.ts";
import { launchSuffix } from "../shared/spawned-for.ts";
import { platformCall } from "./orchestra-inherit.ts";
import type { SeatHolder } from "./orchestra-reap-held.ts";
import type { Run } from "./orchestra-run-types.ts";
import { runKey } from "./orchestra-runs.ts";
import { log } from "./streams.ts";

type Row = Record<string, unknown>;
type Thread = string | null;
interface Holder {
  thread: Thread;
  from: number;
  /** When it let the address go; absent — not seen to: then until the next holder. */
  to?: number;
  /** The last sight of it, renewed at most hourly. */
  seen: number;
}
interface Known {
  /** Since when this file has followed the holders: nothing earlier is known. */
  since: number;
  holders: Record<string, Holder[]>;
  /** `realm` — the case's graph rN: its number is one only there. */
  asks: Record<string, { thread: Thread; at: number; realm?: string }>;
  calls: Record<string, Thread>;
}

const KEEP_MS = 7 * 24 * 60 * 60_000;
const RENEW_MS = 60 * 60_000;
/** The server names a call's moment, this machine a holder's: how far their clocks may differ. */
const MARGIN_MS = 60_000;

const file = (authDir: string): string => join(seamRunDir(authDir), "orchestra-bb-parents.json");
const obj = <T>(v: unknown): Record<string, T> =>
  v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, T>) : {};

/** Unreadable is nothing known, from now on. */
function read(authDir: string): Known {
  let f: Row = {};
  try {
    f = obj(JSON.parse(readFileSync(file(authDir), "utf8")));
  } catch {
    /* none yet */
  }
  const since = typeof f.since === "number" ? f.since : Date.now();
  return { since, holders: obj(f.holders), asks: obj(f.asks), calls: obj(f.calls) };
}

/** One change of the file, written only when something moved. */
function change(authDir: string, act: (k: Known) => void): void {
  try {
    const k = read(authDir);
    const before = JSON.stringify([k.holders, k.asks, k.calls]);
    act(k);
    if (JSON.stringify([k.holders, k.asks, k.calls]) === before) return;
    mkdirSync(seamRunDir(authDir), { recursive: true, mode: 0o700 });
    const tmp = `${file(authDir)}.${randomUUID()}.tmp`;
    writeFileSync(tmp, JSON.stringify(k) + "\n", { mode: 0o600 });
    renameSync(tmp, file(authDir));
  } catch (e) {
    log(`the callers' bb threads are not kept: ${(e as Error).message}`);
  }
}

/** The last holder is here still, or again with nobody between. */
function sighted(h: Holder): void {
  if (h.to === undefined && Date.now() - h.seen <= RENEW_MS) return;
  delete h.to;
  h.seen = Date.now();
}

/** A session holds the address from now on (null — it runs under no bb thread). */
export function noteHeld(authDir: string, address: string, thread: Thread): void {
  change(authDir, (k) => {
    const all = (k.holders[address] ??= []);
    const last = all.at(-1);
    if (last?.thread === thread) sighted(last);
    else all.push({ thread, from: Date.now(), seen: Date.now() });
  });
}

/** The session let the address go. */
export function noteLeft(authDir: string, address: string, thread: Thread): void {
  change(authDir, (k) => {
    const last = k.holders[address]?.at(-1);
    if (last && last.thread === thread && last.to === undefined) last.to = last.seen = Date.now();
  });
}

/** A former build's key named no graph: two graphs' cases of one number shared it. */
const formerAskKey = (address: string, room: string, karta: number): string =>
  `${address}|${room.toLowerCase()}|${karta}`;
const askKey = (realm: string, address: string, room: string, karta: number): string =>
  `${realm}|${formerAskKey(address, room, karta)}`;

/** Where the ask of this very call lies: a former entry only if it is not of another graph's case. */
function askAt(k: Known, realm: string, a: string, room: string, karta: number): string | null {
  const key = askKey(realm, a, room, karta);
  if (Object.hasOwn(k.asks, key)) return key;
  const former = formerAskKey(a, room, karta);
  const of = Object.hasOwn(k.asks, former) ? (k.asks[former].realm ?? realm) : null;
  return of === realm ? former : null;
}

/** An invite of roles into a case, accepted by the server just now: one role stands invited into
 * one case once at a time, so with its moment this names the call. */
export function noteAsk(
  authDir: string,
  addresses: readonly string[],
  thread: Thread,
  room: string,
  kartas: readonly number[],
  realm: string,
): void {
  change(authDir, (k) => {
    for (const a of addresses)
      for (const karta of kartas) {
        const was = askAt(k, realm, a, room, karta);
        if (was) delete k.asks[was]; // a later ask takes the place of the earlier one
        k.asks[askKey(realm, a, room, karta)] = { thread, at: Date.now(), realm };
      }
  });
}

/** The one holder that could have called at that moment; null — none under bb, or a doubt. */
function holderAt(k: Known, address: string, at: number): Thread {
  if (at - MARGIN_MS < k.since || at > Date.now() + MARGIN_MS) return null;
  const all = k.holders[address] ?? [];
  const could = new Set<Thread>();
  for (const [i, h] of all.entries()) {
    const to = h.to ?? all[i + 1]?.from ?? Infinity;
    if (h.from - MARGIN_MS <= at && at <= to + MARGIN_MS) could.add(h.thread);
  }
  return could.size === 1 ? [...could][0] : null;
}

function callerOf(k: Known, row: Row, runs: Record<string, Run>): Thread {
  const author = typeof row.author === "string" ? row.author : "";
  if (!author) return null;
  // A launch's seat carries its call's own suffix. The row must have been seated here: a call
  // handed out again is seated under the same suffix by another machine.
  const own = Object.values(runs).find(
    (r) =>
      r.bb?.thread &&
      r.standing_id &&
      [r.invite, r.pair].some(
        (n) =>
          n && author.endsWith(launchSuffix({ realm: r.realm, room: Number(r.room), invite: n })),
      ),
  );
  if (own) return own.bb?.thread ?? null;
  const at = Date.parse(String(row.at));
  if (!Number.isFinite(at)) return null;
  const key = askAt(k, String(row.realm), author, String(row.room), Number(row.karta));
  if (!key) return holderAt(k, author, at); // no ask of this call's own
  const ask = k.asks[key];
  // Another moment than the ask's: an earlier call into the same case, or clocks too far apart to
  // judge by moments at all.
  delete k.asks[key];
  return Math.abs(ask.at - at) <= MARGIN_MS ? ask.thread : null;
}

/** What a week has passed over; the history then begins there. */
function forget(k: Known): void {
  const old = Date.now() - KEEP_MS;
  k.since = Math.max(k.since, old);
  for (const [key, a] of Object.entries(k.asks)) if (!(a.at > old)) delete k.asks[key];
  for (const [address, all] of Object.entries(k.holders)) {
    const kept = all.filter((h, i) => Math.max(h.seen, h.to ?? all[i + 1]?.from ?? 0) > old);
    if (kept.length) k.holders[address] = kept;
    else delete k.holders[address];
  }
}

/** The queue's rows of this tact get their caller's thread (`bb_parent`); the platform's own call
 * takes its earlier run's instead (orchestra-inherit.ts). `whole` — the graphs read whole. */
export function bindParents(
  authDir: string,
  start: Row[],
  runs: Record<string, Run>,
  holders: readonly SeatHolder[],
  whole: readonly string[],
): void {
  change(authDir, (k) => {
    // A sight only: a new holder is said by the holding itself (bbcaller.ts).
    for (const h of holders)
      for (const a of h.addresses ?? []) {
        const last = k.holders[a]?.at(-1);
        if (last && last.thread === h.thread) sighted(last);
      }
    forget(k);
    const queued = new Set<string>();
    for (const row of start) {
      const key = runKey(String(row.realm), String(row.room), Number(row.invite));
      if (runs[key] || platformCall(row)) continue;
      queued.add(key);
      if (!Object.hasOwn(k.calls, key)) k.calls[key] = callerOf(k, row, runs);
      if (k.calls[key]) row.bb_parent = k.calls[key];
    }
    for (const key of Object.keys(k.calls))
      if (runs[key] || (!queued.has(key) && whole.some((r) => key.startsWith(`${r}|`))))
        delete k.calls[key];
  });
}
