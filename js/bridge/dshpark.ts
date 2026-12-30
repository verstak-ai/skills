// A dormant dsh run's seat parked in the daemon (graph @nks/nks-dev, nodes #10995, #13573, #13572,
// #7493; the steward's decision in case №6685, 20.12): a raised dsh run that ends its turn may
// sleep, and the word a person sends to its seat — a channel word, an ask, the platform's wake-up —
// went to a seat nobody heard, so nothing woke the run. Now the end of such a session hands its
// seat's socket to the daemon instead of the death window, as a daemon handover does (handoff.ts):
// the subscription and its harness session stay, the frames go to the seat's spool — the
// continuation that returns by the hold record drains it on its hello (hold.ts takeSpool) — and a
// word to the seat wakes the run (orchestra-dsh-dormant.ts). Process-wide, by seat id: a
// restarted daemon has none.
import { unlinkSync } from "node:fs";

import { addressedToMine } from "../shared/addressed.ts";
import { apiBase } from "../shared/api/door.ts";
import { DEAD_TOKEN_CODES, EVICTED_CODE, type Frame, type Holder } from "../shared/channel.ts";
import { positiveSeq, seatKey } from "../shared/public-address.ts";
import { after, mineOf, obj, seatIs, str } from "../shared/room-fields.ts";
import { roomKind } from "../shared/room-kinds.ts";
import { bindScope, currentScope, runIn, type Scope } from "../shared/scope.ts";
import { type SessionSnapshot } from "../shared/snapshot.ts";
import { spoolFilePathOf } from "../shared/standings.ts";
import { forgetThread } from "./bbparkrows.ts";
import { CFG } from "./config.ts";
import { endOutcome } from "./dshparkhand.ts";
import { carryParked, frameOrder } from "./dshparkstop.ts";
import { reportEnd } from "./endreport.ts";
import {
  channelSession,
  dropOwnHoldRecord,
  readHoldRecord,
  writeHoldRecord,
} from "./holdrecord.ts";
import { holdChannel } from "./muxhold.ts";
import { windowEnd } from "./orderack.ts";
import { ANSWER_WINDOW_MS } from "./orderjournal.ts";
import { closeSpool, openSpool, spoolFrame } from "./spool.ts";
import { log } from "./streams.ts";

/** The BB thread a person opened behind the seat (bbpark.ts): no run of the orchestrator wakes it. */
export interface Person {
  thread: string;
  /** A word to the seat came. */
  word: () => void;
  /** The park is over, whatever ended it. */
  gone: () => void;
}

export interface Park {
  key: string;
  url: string;
  standing: string;
  since: number;
  /** Words to the seat spooled since the park began. */
  words: number;
  /** Why the hold ended: evicted, stopped, dead, dropped; null — the daemon holds it. */
  gone: string | null;
  /** The conversation is over at its launcher: the seat is being ended (endPark). */
  over?: true;
  holder: Holder;
  /** The launch pair the session stood for: the run's row is found by it before its seat binds;
   * null — no run, a person's thread. */
  pair: { invite: number; room: string } | null;
  person?: Person;
  /** The seats beside on the same channel: a word to one of them wakes too. */
  beside: string[];
  /** Until when a stop order on this seat is carried, or ours awaited (orchestra-quench.ts): the
   * order's answer window — nothing else ends the seat meanwhile (dshparkstop.ts). */
  stopUntil?: number;
  /** The seat as the snapshot names it — the `stop` CLI finds a parked seat by it. */
  seat: {
    name: string;
    realm: string;
    karta: string | number;
    address?: string;
    holder_gen?: number;
  };
  server: string;
  /** The parking session's scope: its config, grant and order journal carry the stop. */
  scope: Scope;
}

const parks = new Map<string, Park>();
const NO_HOLDER: Holder = {
  close() {},
  handOff() {},
  send: () => false,
  seat() {},
  alive: false,
  heardAt: 0,
};
const REVOKED = new Set([4001, 4004]);

const goneWord = (code: number): string =>
  code === EVICTED_CODE
    ? "evicted"
    : REVOKED.has(code)
      ? "stopped"
      : DEAD_TOKEN_CODES.includes(code)
        ? "dead"
        : "dropped";

/** An invite (or its withdrawal) names this seat itself — not only the role whose call it is. */
function namesSeat(f: Record<string, unknown>): boolean {
  const line = obj(f.line);
  const target = after(str(line.key), "invite:");
  return (!!target && mineOf(f).includes(target)) || seatIs(f, obj(line.fields).standing) === true;
}

/** A word that wakes the run: a message to the seat — a direct word, the platform's wake-up; a
 * case's frame only when addressed to the seat by the shared rule (addressed.ts, #6574), a graph
 * event never. Beyond that rule the wake keeps its own judgement (graph @nks/nks-dev, node
 * #14861): a case's closing the tact judges by the journal, a role's call raises a fresh run,
 * and a word in flight wakes by its body alone — its said still passes through the rule, which
 * remembers the word for its body, so the body wakes exactly once. */
export function wakesSeat(frame: Frame | null, seat: string, beside: string[] = []): boolean {
  if (frame?.type !== "message" || frame.provenance?.via === "graph") return false;
  const f = frame as Record<string, unknown>;
  const room = !!f.room || (typeof f.event_kind === "string" && f.event_kind.startsWith("room."));
  if (!room) return true;
  if (![seat, ...beside].includes(String(frame.to_standing_id))) return false;
  const rk = roomKind(frame);
  // An old-form case frame (no event_kind) keeps the old rule: delivery alone wakes it.
  if (!rk) return true;
  const addressed = addressedToMine(frame);
  if (rk.kind === "closing" || rk.kind === "closed") return false;
  if ((rk.kind === "invite" || rk.kind === "withdraw") && !namesSeat(f)) return false;
  if (rk.phase) return false;
  return addressed;
}

function onRaw(p: Park, path: string, raw: string): void {
  let f: Frame | null = null;
  try {
    f = JSON.parse(raw) as Frame;
  } catch {
    /* not JSON — spooled as is */
  }
  if (f?.type === "hello") return;
  // The server asks whether the seat lives (graph @nks/nks-dev, node #14876): the park answers for
  // the conversation, not for a process — one that can be woken is present, a word reaches it. A
  // launcher out of reach changes nothing: two "unknown" in a row would end the seat by silence.
  if (f?.type === "life_check") {
    if (
      positiveSeq(f.life_seq) &&
      seatKey(f) === p.standing &&
      positiveSeq(f.holder_gen) &&
      f.holder_gen === p.seat.holder_gen
    )
      p.holder.send(
        JSON.stringify({
          type: "life",
          realm: f.realm,
          standing_seq: f.standing_seq,
          holder_gen: f.holder_gen,
          life_seq: f.life_seq,
          state: p.over ? "gone" : "present",
        }),
      );
    return;
  }
  // A stop order — ours or a person's: the park is the holder and carries it (dshparkstop.ts).
  if (f?.type === "stop") return carry(p, path, f);
  // The seat already ended by another's hand: nothing to carry.
  if (f?.type === "standing_ended") {
    if (
      seatKey(f) === p.standing &&
      positiveSeq(f.holder_gen) &&
      f.holder_gen === p.seat.holder_gen
    )
      ended(p, path, "stopped", true);
    return;
  }
  spoolFrame(path, raw);
  if (!wakesSeat(f, p.standing, p.beside)) return;
  p.words++;
  p.person?.word();
}

function carry(p: Park, path: string, f: Frame): void {
  if (p.gone) return;
  // Another seat's order on a shared channel is none of this park's: no lock, nothing carried.
  const o = frameOrder(f);
  if (!o || o.standing_id !== p.standing || o.holder_gen !== p.seat.holder_gen)
    return log(`parked seat ${p.key}: a stop frame for another seat or without an order — ignored`);
  // The order's answer window, counted from the frame's receipt or its issue, the later: a frame
  // that came late (a resend after a reconnect, a clock ahead) still locks while it is carried.
  const at = Date.now();
  const issued = Date.parse(o.issued_at ?? "");
  const from = Number.isFinite(issued) ? Math.max(at, issued) : at;
  p.stopUntil = windowEnd({ ...o, issued_at: new Date(from).toISOString() }, at);
  void runIn(p.scope, () => carryParked(p.url, p.standing, f))
    .then((end) => {
      if (end) ended(p, path, "stopped", true);
    })
    .catch((e: Error) => log(`parked seat ${p.key}: the stop order not carried — ${e.message}`));
}

function ended(p: Park, path: string, why: string, close = false): void {
  if (p.gone) return;
  p.gone = why;
  if (why === "stopped") dropOwnHoldRecord(p.key, p.url); // #14957
  closeSpool(path);
  if (close) p.holder.close(`parked seat ${why}`);
  log(`parked seat ${p.key}: ${why}`);
  if (!p.person) return; // a run's: its tact reads how the hold ended (parkGone)
  if (parks.get(p.standing) === p) parks.delete(p.standing);
  p.person.gone();
}

/** Keep hearing direct words across transport failures, including on sleeping runs (#15287). */
function openPark(p: Park, path: string): void {
  const open = (): Holder =>
    holdChannel({
      url: p.url,
      // The channel stays its session's: another name would raise the holder's generation (#15447).
      sessionId: bindScope(channelSession),
      onFrame: (raw) => onRaw(p, path, raw),
      onDeadToken: (code) => ended(p, path, goneWord(code)),
      onStopped: () => ended(p, path, "stopped"),
      onEvicted: () => ended(p, path, "evicted"),
      onServiceAlive: () => {},
      onNote: (text) => log(`parked seat ${p.key}: ${text}`),
    });
  p.holder = runIn(p.scope, open);
}

/** Take the session's live socket of `standing` over (runend.ts): kept until let go or gone.
 * `holder` null — the former daemon's park, its channel opened anew (bbpark.ts). */
export function parkSeat(
  holder: Holder | null,
  key: string,
  url: string,
  standing: string,
  pair: Park["pair"],
  seat: Park["seat"],
  more: { beside?: string[]; person?: Person; words?: number } = {},
): void {
  const path = spoolFilePathOf(CFG.authDir, key);
  openSpool(path);
  const p: Park = {
    key,
    url,
    standing,
    since: Date.now(),
    words: more.words ?? 0,
    gone: null,
    holder: holder ?? NO_HOLDER,
    pair,
    person: more.person,
    beside: more.beside ?? [],
    seat,
    server: CFG.serverUrl,
    scope: currentScope(),
  };
  parks.set(standing, p);
  if (holder)
    holder.handOff(
      (raw) => onRaw(p, path, raw),
      (code) => {
        const why = goneWord(code);
        if (why === "dropped" && !p.gone && parks.get(standing) === p) openPark(p, path);
        else ended(p, path, why);
      },
    );
  else openPark(p, path);
  log(
    p.person
      ? `parked seat ${key} (${standing}): bb thread ${p.person.thread} is unloaded — the daemon holds it (#14829)`
      : `parked seat ${key} (${standing}): its dsh run may sleep — the daemon holds it (#13573)`,
  );
}

/** A frame the leaving session had not handed on: it sleeps with the seat. */
export function parkFrame(standing: string, raw: string): void {
  const p = parks.get(standing);
  if (p && !p.gone) onRaw(p, spoolFilePathOf(CFG.authDir, p.key), raw);
}

export const parkOf = (standing: string | null | undefined): Park | undefined =>
  standing ? parks.get(standing) : undefined;

/** A sleep has no window now (#5042): the parked seat's hold record would lapse at its age
 * (six hours) and the continuation could not return by it — it is kept fresh while held. */
const TOUCH_MS = 60 * 60_000;
export function touchPark(standing: string): void {
  const p = parks.get(standing);
  const rec = p && !p.gone ? readHoldRecord(p.key, true) : null;
  if (!p || !rec || rec.url !== p.url || Date.now() - (rec.at ?? 0) < TOUCH_MS) return;
  runIn(p.scope, () => writeHoldRecord(p.key, rec)); // signed by the parked session, not the daemon
}

export function expectOwnStop(standing: string): void {
  const p = parks.get(standing);
  // Its frame names the order's own window when it comes (carry); until then the default one.
  if (p) p.stopUntil = Date.now() + ANSWER_WINDOW_MS;
}

/** An order on the seat is being carried or awaited: nothing else ends the seat meanwhile —
 * past the order's answer window the waiting is over. */
export const carrying = (p: Park, now = Date.now()): boolean =>
  !p.gone && p.stopUntil !== undefined && now < p.stopUntil;

/** Let the seat go: for a continuation the spool stays for the returning session; for an end
 * (`drop`) it goes. Answers the words it took. */
export function unpark(standing: string, why: string, drop = true): number {
  const p = parks.get(standing);
  if (!p) return 0;
  parks.delete(standing);
  const path = spoolFilePathOf(CFG.authDir, p.key);
  ended(p, path, why, true);
  if (drop)
    try {
      unlinkSync(path);
    } catch {
      /* none written */
    }
  return p.words;
}

/** The seat's own session came back to it past the orchestrator — a person's word opened the bb
 * thread (#14753): the park lets go first, or the return would evict it as a stranger; what it
 * spooled goes to the session. */
export function reclaimPark(key: string): void {
  forgetThread(key); // a later daemon does not take it either (bbpark.ts)
  for (const p of [...parks.values()])
    if (p.key === key) unpark(p.standing, "its session returned to it", false);
}

/**
 * The session is not returnable (#12741): the seat ends by its own token — the vest of a deleted
 * harness session ends the seats bound to it at once, by the seat itself (endreport.ts), as the
 * own revoke does when the seat's MCP session is still known (orchestra-own-revoke.ts).
 */
export async function endPark(standing: string): Promise<string> {
  const p = parks.get(standing);
  if (!p) return "no_park";
  // A stop order the park carries ends the seat itself: no second end over it.
  if (carrying(p)) return "order_carried";
  p.over = true;
  parks.delete(standing);
  const r = p.gone ? null : await reportEnd(p.url, "session_deleted");
  const path = spoolFilePathOf(CFG.authDir, p.key);
  ended(p, path, "ended", true);
  try {
    unlinkSync(path);
  } catch {
    /* none written */
  }
  dropOwnHoldRecord(p.key, p.url);
  return endOutcome(r, standing);
}

export const parked = (): Park[] => [...parks.values()];

/** The parked seats in the machine's inventory (snapshot.ts): the human's `stop` finds a sleeping
 * seat there and orders it to stop — the park carries the order (LAB 8.38.1, T8-live2: «absent
 * from its local session list», exit 1). Each is a holder of its own, harness `parked`. */
export const parkSnapshots = (build: string): SessionSnapshot[] =>
  [...parks.values()]
    .filter((p) => !p.gone)
    .map((p) => ({
      local_id: `parked-${p.key}`,
      thin_pid: 0,
      attached: false,
      harness: "parked",
      harness_session: null,
      ...(p.person ? { bb_thread_id: p.person.thread } : {}),
      cwd: "",
      build,
      server: p.server,
      api: apiBase(p.url),
      places: [{ ...p.seat, primary: true, standing_id: p.standing, listening: true }],
    }));
