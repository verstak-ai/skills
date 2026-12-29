// One seat channel's subscription on the dispatcher connection (graph @nks/nks-dev, node #8620):
// what the holder facade (muxhold.ts) and the router (muxroute.ts) share. The dedup window is the
// subscription's, not the connection's: a frame sent again in a new subscription after a break
// or a resubscribe is known by its id (the last 1000 ids of the channel).
import { type Frame, type Holder, type HoldOptions } from "../shared/channel.ts";
import { presentHolder } from "../shared/channel-wire.ts";
import { normalizeMessage } from "../shared/complete-message.ts";
import { addressed, deliveryKey, positiveSeq, seatKey } from "../shared/public-address.ts";
import { bindScope, currentScope } from "../shared/scope.ts";
import { channelSession, sessionOfBridge } from "./holdrecord.ts";
import { type Lost, type TickEntry } from "./muxtick.ts";
import { noteMarkSent, noteMarksPending } from "./personmark.ts";
import { heardStatus } from "./statusheard.ts";

const SEEN_MAX = 1000;

export interface Sub {
  secret: string;
  /** The daemon session (shared/scope.ts) that holds it: one channel, one holding session (#310). */
  scope: string;
  /** The server's answer to a tact busy line, kept for the holding session's next reply (#289). */
  heard: (f: Frame) => void;

  /** A tact frame carrying this session's human mark went on the wire (personmark.ts). */
  markSent: (mark: string) => void;
  /** A tick refusal under this subscription: the marks sent under it are pending again (personmark.ts). */
  markPending: (marks: string[], why: string) => void;
  sessionId: () => string | null;
  /** The harness session the subscribe names (holdrecord.ts channelSession): the end event names it too. */
  harness: () => string | null;
  o: HoldOptions;
  /** The ref of the subscribe in flight on the current connection. */
  ref: string | null;
  /** From hello: the channel and the server's subscription id. */
  channel: string | null;
  sub: string | null;
  nextSeq: number;
  generations: Map<string, number>;
  /** Seats that ended since the last hello: the next one need not name them. */
  over: Set<string>;
  gap?: Frame;
  /** Unsubscribed by the bridge itself at a gap, to subscribe again: the server's 1000 is awaited. */
  left?: boolean;
  /** hello came on the current connection. */
  live: boolean;
  /** The holder let it go: unsubscribed or about to be. */
  closed: boolean;
  /** Seat ids of the channel from the last hello, and how many seats it named, ids or not. */
  standings: string[];
  seats: number;
  /** An unasked 1000 had its one resubscribe; the next ends it unless a tact passed from helloAt. */
  resubscribed: boolean;
  helloAt: number;
  handing: { onFrame: (raw: string) => void; onGone: (code: number) => void } | null;
  /** No dispatcher: the holder holds its own socket now. */
  fallback: Holder | null;
  heardAt: number;
  tries: number;
  retry: ReturnType<typeof setTimeout> | null;
  seen: Set<string>;
  /**
   * Busy and usage lines given before hello, the last per seat and kind (#8620 v15): into the
   * tact once hello names the seats; if no dispatcher turns out to be there, the old way.
   */
  early: Early[];
}

/** Whom a line is for: a seat id; EVERY — each seat of the channel; null — the own seat, id unknown. */
export const EVERY = Symbol("every seat");
export type SeatScope = string | null | typeof EVERY;

/** `url` — the address the line was given for; `lost` — no dispatcher after all: the old way. */
export interface Early {
  url: string;
  scope: SeatScope;
  fields: Pick<TickEntry, "status" | "usage" | "person_said_at" | "person_tracked">;
  lost?: () => void;
}

const kindOf = (e: Early): string =>
  "status" in e.fields ? "status" : "usage" in e.fields ? "usage" : "person_said_at";

/**
 * Held for hello: a newer line replaces every older one of its kind it covers — one without a
 * seat id (the own seat unknown, or each seat) covers them all, one with an id covers that seat.
 */
export function holdEarly(s: Sub, e: Early): void {
  const covered = (x: Early): boolean =>
    kindOf(x) === kindOf(e) && (typeof e.scope !== "string" || x.scope === e.scope);
  s.early = s.early.filter((x) => !covered(x)).concat(e);
}

// The seat ids a line goes to (#8620 v15): each record names its seat on a channel of several;
// without a known id only a channel of one seat takes a line — none fans out to all.
export function seatsFor(s: Sub, scope: SeatScope): (string | null)[] {
  if (typeof scope === "string") return [scope];
  if (scope === EVERY && s.standings.length) return s.standings;
  if (s.standings.length === 1) return s.standings;
  return s.seats <= 1 && !s.standings.length ? [null] : [];
}

export const entryOf = (
  channel: string,
  id: string | null,
  fields: Early["fields"],
): TickEntry => ({
  channel_id: channel,
  ...(id ? { standing_id: id } : {}),
  ...fields,
});

export function newSub(secret: string, o: HoldOptions): Sub {
  return {
    secret,
    scope: currentScope().id,
    heard: bindScope(heardStatus),
    markSent: bindScope(noteMarkSent),
    markPending: bindScope((marks: string[], why: string) => noteMarksPending(marks, why)),
    sessionId: bindScope(sessionOfBridge),
    harness: bindScope(channelSession),
    o,
    ref: null,
    channel: null,
    sub: null,
    nextSeq: 1,
    generations: new Map(),
    over: new Set(),
    live: false,
    closed: false,
    standings: [],
    seats: 0,
    resubscribed: false,
    helloAt: 0,
    handing: null,
    fallback: null,
    heardAt: 0,
    tries: 0,
    retry: null,
    seen: new Set(),
    early: [],
  };
}

/**
 * A seat of the live channel by its register receipt (graph @nks/nks-dev, node #15404): hello
 * names it only on the next subscription. null — it ended: that hello need not name it.
 */
export function noteSeat(s: Sub, key: string, gen: number | null): void {
  if (!s.channel) return; // before the first hello: it names every seat
  s.standings = s.standings.filter((k) => k !== key);
  if (gen === null) s.over.add(key);
  else {
    s.generations.set(key, gen);
    s.over.delete(key);
    s.standings.push(key);
  }
  s.seats = s.standings.length;
}

/** True — the id is new to the subscription and is now remembered. */
export function firstSeen(s: Sub, id: string): boolean {
  if (s.seen.has(id)) return false;
  s.seen.add(id);
  if (s.seen.size > SEEN_MAX) s.seen.delete(s.seen.values().next().value as string);
  return true;
}

/** A frame of the subscription to its holder, once by its id; true — it carries a seq to ack. */
export function deliver(s: Sub, f: Frame): boolean {
  if (
    !s.live ||
    !positiveSeq(f.channel_seq) ||
    String(f.channel_seq) !== s.channel ||
    !positiveSeq(f.sub) ||
    String(f.sub) !== s.sub
  )
    return false;
  s.heardAt = Date.now();
  const id = deliveryKey(f);
  if (f.type === "life_check" || f.type === "standing_ended" || f.type === "stop") {
    if (!presentHolder(s.generations, f)) return false;
    if (f.type === "standing_ended") noteSeat(s, seatKey(f), null);
    const seat = asSeatFrame(f);
    if (s.handing) s.handing.onFrame(seat.raw);
    else s.o.onFrame(seat.raw, seat.frame);
    return false;
  }
  // Only messages stand in the numbered prefix (#15406): another service word is no gap in it — the
  // holder judges its type (frametypes.ts, #14554), as on a socket per seat.
  if (f.type !== "message") {
    const word = asSeatFrame(f);
    if (s.handing) s.handing.onFrame(word.raw);
    else s.o.onFrame(word.raw, word.frame);
    return false;
  }
  if (
    !positiveSeq(f.seq) ||
    !id ||
    // A seat that ended since hello is still the channel's: its last frame is no gap.
    !(s.standings.includes(seatKey(f.to)) || s.generations.has(seatKey(f.to))) ||
    f.seq > s.nextSeq ||
    !addressed(f)
  ) {
    if (!s.gap) {
      s.gap = f;
      s.o.onNote?.(`mux_gap c${s.channel} sub=${s.sub} seq=${s.nextSeq}`);
    }
    return false;
  }
  if (f.seq < s.nextSeq) return s.seen.has(id);
  if (!s.seen.has(id)) {
    const seat = asSeatFrame(f);
    try {
      if (s.handing) s.handing.onFrame(seat.raw);
      else if (s.o.onFrame(seat.raw, seat.frame) === false) {
        s.gap = f;
        return false;
      }
    } catch {
      s.gap = f;
      s.o.onNote?.("mux_delivery_failed");
      return false;
    }
    if (!s.live || s.closed || s.sub !== String(f.sub) || s.channel !== String(f.channel_seq))
      return false;
    firstSeen(s, id);
  }
  s.nextSeq++;
  delete s.gap;
  return true;
}

/** Lines given before hello, now that hello named the channel and its seats; `lost` rides on. */
export function earlyLines(s: Sub, channel: string): [TickEntry, Lost][] {
  return s.early
    .splice(0)
    .flatMap(({ scope, fields, lost }) =>
      seatsFor(s, scope).map((id): [TickEntry, Lost] => [entryOf(channel, id, fields), lost]),
    );
}

/** The frame as a seat's own socket gives it: the connection's labels stripped. */
export function asSeatFrame(f: Frame): { raw: string; frame: Frame } {
  const { channel_id: _c, sub: _s, seq: _q, ref: _r, ...rest } = f;
  if (f.type === "message") normalizeMessage(rest);
  return { raw: JSON.stringify(rest), frame: rest as Frame };
}
