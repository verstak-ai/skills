// One row of an earlier build rewritten under its public addresses (graph @nks/nks-dev, nodes
// #15497, #15408), once orchestra-legacy-runs.ts has proven its seats. Every place where the row
// or what lies beside it repeats an address moves together: the tree's (its cleanup compares them),
// the seat in our own stops and in the sleep, the proof bound to the run's identity, the receipt of
// an exec launch. The rest of the row stays as it lay.
import { writeAttemptFile } from "./exec-attempt-io.ts";
import { execIdentity, type ExecReceipt, readReceipt } from "./exec-receipt.ts";
import { foldTape } from "./orchestra-quench.ts";
import { terminalState } from "./orchestra-run-end.ts";
import { type Run, runIdentity, runKey } from "./orchestra-runs.ts";

export type SeatSignal = Record<string, unknown>;

/** A raised seat as the tape told of it. */
export interface LegacySeat {
  /** Its public address (seatKey). */
  key: string;
  seq: number;
  name: string;
  /** What its name ends with, `.run-<mark>`; null — a name of another form. */
  mark: string | null;
  /** The case and the invite it was raised for. */
  room: number;
  invite: number;
  gen: number;
  /** It sat in a case at least once. */
  sat: boolean;
  /** Its composition at the greatest n, and the last signal of any cause. */
  composition?: SeatSignal;
  last?: SeatSignal;
}

const UUID_IN = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
const UUID = new RegExp(`^${UUID_IN}$`, "i");

/** A row of a build before public addresses: the graph in full, the case by its database id. */
export const legacyRow = (r: Run): boolean =>
  typeof r.realm === "string" &&
  r.realm.startsWith("@") &&
  typeof r.room === "string" &&
  UUID.test(r.room);

/** The case as it may be told: an earlier build's id never leaves the registry (#8930). */
export const caseNo = (r: Run): string => (legacyRow(r) ? "?" : r.room);

/** A text as it may be told: the uuid an earlier build named its trees and cases by is left out of
 * it (#15408), the folder and the repository stay. */
export const told = (text: string): string => text.replace(new RegExp(UUID_IN, "gi"), "…");

/** The row under its public addresses; `seats` — proven its own, the one it holds now first. */
export function publicRow(old: Run, realm: string, seats: LegacySeat[]): Run {
  const r = structuredClone(old);
  const [now] = seats;
  const own = [...new Set(seats.map((s) => s.key))];
  r.realm = realm;
  r.room = String(now.room);
  if (r.tree && r.tree.realm === old.realm && r.tree.room === old.room) {
    r.tree.realm = realm;
    r.tree.room = r.room;
  }
  // Claims named seats by their old ids: the fold below lays them anew.
  delete r.seat_claims;
  if (old.standing_id) {
    r.standing_id = now.key;
    r.holder_gen = now.gen;
    if (now.sat) r.sat = true;
    if (r.sent)
      r.sent = r.sent.map((s) => (s.seat === old.standing_id ? { ...s, seat: now.key } : s));
  }
  if (r.dormant) {
    // Every cursor of the sleep counts a case's own entries (#4949), the call's among them. Those
    // of the child cases lie under ids nothing maps to a number: what was written before the sleep
    // is passed by its moment — unless that build still owed a word of theirs (`last` 0).
    const { children, karta, asks, ...sleep } = r.dormant;
    const cursors = Object.values(children ?? {});
    const passed = cursors.length > 0 && cursors.every((c) => c.last !== 0);
    r.dormant = {
      ...sleep,
      seats: own,
      ...(passed ? { children_since: sleep.since } : {}),
      ...(karta ? { karta: `${realm}#${r.karta}` } : {}),
      // Only the call's own seats' asks were ever kept here.
      ...(asks ? { asks: Object.fromEntries(Object.keys(asks).map((n) => [n, now.key])) } : {}),
    };
  }
  if (r.orders?.length && !r.foreign_stop)
    r.unnamed_orders = {
      until: r.stopping_at ?? r.dormant?.since ?? r.at,
      reasons: [...new Set((r.sent ?? []).filter((s) => s.order).map((s) => s.reason))],
    };
  if (!terminalState(r.state)) {
    // What the tape said past the row's last n: its cursor may stand behind it by now.
    const after = seats
      .filter((s) => !old.standing_id || s === now)
      .flatMap((s) => [s.composition, s.last])
      .filter((s): s is SeatSignal => !!s && (r.n === undefined || Number(s.n) > r.n));
    foldTape(realm, after, { [runKey(realm, r.room, r.invite)]: r });
  }
  if (old.client_gone?.identity === runIdentity(old))
    r.client_gone = { ...old.client_gone, identity: runIdentity(r) };
  return r;
}

/** The exec launch's receipt is bound to the row's addresses: it takes the new ones first, so a
 * registry write that did not come leaves a pair the next pass moves again. False — its launch is
 * still being prepared by another process: the row waits. */
export function receiptMoved(old: Run, next: Run): boolean {
  if (!old.exec) return true;
  const [was, now] = [execIdentity(old), execIdentity(next)];
  let receipt: ExecReceipt;
  try {
    receipt = readReceipt(old.exec.receipt);
  } catch {
    return true; // unreadable under either address: the row's own judgement says so
  }
  if (receipt.identity !== was) return true;
  if (receipt.phase !== "ready" && receipt.phase !== "ambiguity") return false;
  writeAttemptFile(
    old.exec.receipt,
    JSON.stringify({ ...receipt, identity: now }),
    false,
    (raw) => {
      if ((JSON.parse(raw) as ExecReceipt).identity !== was) throw new Error("attempt_changed");
    },
  );
  return true;
}
