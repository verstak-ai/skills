// Frames of the dispatcher connection to the sessions of the daemon (graph @nks/nks-dev, nodes
// #8622, #8616, #8621): a subscription per seat channel, the table channel_id → the session
// holding it; a frame goes to that session only and is acked {channel_id, sub, seq}, a repeat
// of its id is acked and goes to no one; a frame without a channel — the journal, no one.
import { CHANNEL } from "../delivery/index.ts";
import { statusUrl } from "../shared/api/channel.ts";
import { addressVersion } from "../shared/api/public-version.ts";
import { type Frame, holdSocket } from "../shared/channel.ts";
import { lostSeats } from "../shared/channel-wire.ts";
import { words } from "../shared/lang.ts";
import {
  heldSeat,
  positiveSeq,
  seatFields,
  seatKey,
  standingKey,
} from "../shared/public-address.ts";
import { noteChannelSession } from "./channelnamed.ts";
import { receive } from "./mux-receive.ts";
import { closedBy, type Ends, refusedBy } from "./muxends.ts";
import { type FrameRoutes, routeFrame } from "./muxframe.ts";
import { lifeOfLetGo } from "./muxlifecheck.ts";
import { createLink, type Link } from "./muxlink.ts";
import { pauseOf } from "./muxprobe.ts";
import { asSeatFrame, earlyLines, holdEarly, type Sub } from "./muxsub.ts";
import { createTable, type SubTable } from "./muxtable.ts";
import { createTicker, type Ticker } from "./muxtick.ts";
import { namesMark, notStored } from "./personmark.ts";
import { log } from "./streams.ts";

export interface Mux extends Pick<SubTable, "liveOf" | "heldOf" | "settled"> {
  readonly link: Link;
  readonly ticker: Ticker;
  add(s: Sub): void;
  /** The holder lets the subscription go: its leaving lines in one tick, then unsubscribe. */
  release(s: Sub): void;
  /** The secret's channel goes through the dispatcher, not a socket per seat. */
  carries(secret: string): boolean;
}

/** `onSocket` — a subscription went to a socket per seat: what it held for hello is its. */
export function createMux(url: string, onSocket?: (s: Sub) => void): Mux {
  const table = createTable();
  const { subs, byRef, byChannel, onSockets, active } = table;
  let refs = 0;
  /** The harness session and resume flag each subscribe in flight named, by its ref. */
  const asked = new Map<string, { session: string | null; resume: boolean }>();
  const link: Link = createLink(url, {
    wanted: () => active().length > 0,
    onOpen: () => active().forEach(subscribe),
    onMessage: (raw) => routeFrame(raw, routes),
    onDrop,
    onHung: (text) => active().forEach((s) => (s.o.onHung ?? s.o.onNote)?.(text)),
    onFallback: () => [...subs].forEach(toSocket),
  });
  // A human mark is taken only once its frame is on the wire, never on queuing (personmark.ts).
  const ticker = createTicker(
    (tick) => {
      const entries = tick.entries.map(({ channel_id, standing_id, ...fields }) => ({
        ...fields,
        channel_seq: Number(channel_id),
        sub: Number(byChannel.get(channel_id)?.sub),
        ...(standing_id ? seatFields(standing_id) : {}),
      }));
      if (entries.some((e) => !positiveSeq(e.sub)) || !link.send({ ...tick, entries }))
        return false;
      for (const e of tick.entries)
        if (e.person_said_at) byChannel.get(e.channel_id)?.markSent(e.person_said_at);
      return true;
    },
    (channel) => byChannel.get(channel)?.sub ?? null,
  );

  function subscribe(s: Sub): void {
    if (s.retry) clearTimeout(s.retry);
    s.retry = null;
    if (s.closed || s.fallback) return;
    if (!link.open) return link.connect();
    s.ref = String(++refs);
    byRef.set(s.ref, s);
    const session = s.harness();
    const resume = s.o.resume?.() ?? null;
    asked.set(s.ref, { session, resume: resume !== null }); // committed only once hello accepts it
    link.send({
      type: "subscribe",
      public_addresses: addressVersion,
      secret: s.secret,
      ref: refs,
      ...(session ? { session_id: session } : {}),
      ...(resume ? { resume } : {}),
    });
  }

  function toSocket(s: Sub): void {
    subs.delete(s);
    if (s.handing) return end(s, () => s.handing?.onGone(0));
    onSockets.add(s.secret);
    if (s.closed) return;
    s.fallback = holdSocket(s.o);
    onSocket?.(s);
  }

  function end(s: Sub, word?: () => void): void {
    Object.assign(s, { closed: true, live: false });
    subs.delete(s);
    if (s.channel && byChannel.get(s.channel) === s) byChannel.delete(s.channel);
    if (s.retry) clearTimeout(s.retry);
    if (s.channel) ticker.drop(s.channel); // its leaving lines went before the unsubscribe
    word?.();
    s.handing = null;
    if (!active().length) link.idle();
  }

  // Lines put for the tact while the subscription lived wait for its next hello (#8620 v15): the
  // server refuses them before it. The pulse is not held: the holding sends one on hello.
  function holdBack(s: Sub): void {
    if (!s.channel) return;
    const url = statusUrl(s.o.url);
    for (const [
      { standing_id: id, status, usage, person_said_at, person_tracked },
      lost,
    ] of ticker.take(s.channel)) {
      if (typeof status === "string") holdEarly(s, { url, scope: id ?? null, fields: { status } });
      if (usage) holdEarly(s, { url, scope: id ?? null, fields: { usage }, lost });
      const tracked = person_tracked ? { person_tracked } : {};
      if (person_said_at)
        holdEarly(s, { url, scope: id ?? null, fields: { person_said_at, ...tracked }, lost });
    }
  }

  // The channel stays routed meanwhile: a channel_closed before the new hello is still its word.
  function again(s: Sub): void {
    s.live = false;
    holdBack(s);
    s.o.onDropped?.();
    s.retry = setTimeout(() => subscribe(s), pauseOf(s.tries++));
  }

  function onDrop(): void {
    byRef.clear();
    asked.clear(); // the subscribes in flight went with the link: none of them is accepted now
    byChannel.clear();
    for (const s of [...subs]) {
      if (s.handing) end(s, () => s.handing?.onGone(1006));
      else if (s.closed) subs.delete(s);
      else {
        if (s.live) s.o.onDropped?.();
        Object.assign(s, { live: false, ref: null });
        holdBack(s);
      }
    }
  }

  function hello(s: Sub, f: Frame): void {
    const channel = String(f.channel_seq);
    const named = f.standings ?? [];
    const ref = typeof f.ref === "string" ? f.ref : positiveSeq(f.ref) ? String(f.ref) : s.ref;
    const req = ref ? asked.get(ref) : undefined;
    const known = { channel: Number(s.channel), seats: s.generations, over: s.over };
    const lost = Array.isArray(named) ? lostSeats(known, named, s.o.main?.()) : null;
    if (
      f.public_addresses !== addressVersion ||
      !positiveSeq(f.channel_seq) ||
      !positiveSeq(f.sub) ||
      !Array.isArray(named) ||
      !named.length ||
      named.some((x) => !heldSeat(x, f.channel_seq)) ||
      new Set(named.map(seatKey)).size !== named.length ||
      !lost ||
      (s.channel && (s.channel !== channel || s.sub === String(f.sub))) ||
      (byChannel.has(channel) && byChannel.get(channel) !== s) ||
      (!s.closed && s.o.confirmHello && !s.o.confirmHello(f, req?.session ?? null))
    ) {
      if (positiveSeq(f.channel_seq) && positiveSeq(f.sub))
        link.send({ type: "unsubscribe", channel_seq: f.channel_seq, sub: f.sub });
      return refused(s, req?.resume ? "resume_receipt_mismatch" : "invalid_public_hello");
    }
    // The subscription is accepted: the harness session it named is the channel's now (#6388).
    if (ref && req) noteChannelSession(s.secret, req.session);
    if (ref) asked.delete(ref);
    Object.assign(s, { channel, sub: String(f.sub), nextSeq: 1, heardAt: Date.now() });
    byChannel.set(channel, s);
    if (s.closed)
      return void link.send({ type: "unsubscribe", channel_seq: f.channel_seq, sub: f.sub });
    const standings = named.map((x) => standingKey(x.realm, x.standing_seq));
    s.generations = new Map(named.map((x) => [seatKey(x), Number(x.holder_gen)]));
    s.over.clear();
    s.left = false;
    delete s.gap;
    // From its hello the subscription earns back its resubscribe after an unasked 1000 (muxends.ts).
    Object.assign(s, { live: true, tries: 0, standings, seats: named.length, helloAt: Date.now() });
    for (const [e, lost] of earlyLines(s, channel)) ticker.put(e, lost);
    link.proven(Number(f.ping_interval_seconds) * 1000);
    for (const end of lost) s.o.onFrame(JSON.stringify(end), end);
    const seat = asSeatFrame(f);
    s.o.onFrame(seat.raw, seat.frame);
  }

  function frame(s: Sub, f: Frame, channel: string): void {
    void receive(s, f, (part) =>
      link.send({ type: "ack", channel_seq: Number(channel), sub: part.sub, seq: part.seq }),
    ).then(() => {
      if (s.live && !s.closed && s.gap && s.sub === String(f.sub)) {
        link.send({ type: "unsubscribe", channel_seq: Number(channel), sub: f.sub });
        s.left = true; // its 1000 answers this unsubscribe, not a server's own close
        again(s);
      }
    });
  }

  const ends: Ends = { end, again, toSocket };
  // A refused subscribe names nothing for the channel: the confirmed session stays (#6388).
  const refused = (s: Sub, code: string): void => {
    if (s.ref) asked.delete(s.ref);
    refusedBy(ends, s, code);
  };
  const closed = (s: Sub, code: number, why: string): void => {
    if (code !== 1000 || !s.left) return closedBy(ends, s, code, why);
    s.left = false;
  };
  // A life check of a channel no subscription holds: gone only for a seat the server ended.
  const life = (channel: string, f: Frame): void => lifeOfLetGo(link, channel, f);
  // A tick line refused for its human mark, or not_stored (api 0.218.1): the api names the sub
  // and, when the line named one, its standing_id (mux_sub.rs) — the marks sent under it, of
  // that seat only when named, go back to pending, none is refused; the rest of those lines goes
  // again (muxmarks.ts, personmark.ts).
  function rowRefused(channel: string, f: Frame): void {
    if (!notStored(f.code, f.reason) && !namesMark(f.code, f.reason, f.message)) return;
    const sub = positiveSeq(f.sub) ? String(f.sub) : undefined;
    const seat = standingKey(f.realm, f.standing_seq) || undefined;
    const marks = ticker.markRefused(channel, sub, seat);
    byChannel.get(channel)?.markPending(marks, String(f.code ?? ""));
  }
  const routes: FrameRoutes = { byRef, byChannel, hello, refused, closed, frame, life, rowRefused };

  // As a 4000 from the server: «another holds the channel» — the holding session named.
  function refuseTwice(s: Sub, held: Sub): void {
    const text = words(CHANNEL).twice(held.scope);
    log(`dispatcher: ${text}`);
    Object.assign(s, { closed: true, live: false });
    // After holdChannel has returned its holder: the word finds the holding as a 4000 would.
    queueMicrotask(() => {
      s.o.onNote?.(text);
      (s.o.onEvicted ?? s.o.onDeadToken)(4000);
    });
  }

  return {
    link,
    ticker,
    add(s) {
      onSockets.delete(s.secret);
      // A second session on a held channel would take its frames silently (#310): refused aloud.
      const held = active().find((x) => x.secret === s.secret && x.scope !== s.scope && !x.handing);
      if (held) return refuseTwice(s, held);
      subs.add(s);
      subscribe(s);
    },
    release(s) {
      if (s.closed) return;
      s.closed = true;
      if (s.live && s.channel) {
        ticker.flushChannel(s.channel);
        link.send({ type: "unsubscribe", channel_seq: Number(s.channel), sub: Number(s.sub) });
      }
      if (!s.live && !(s.ref && byRef.has(s.ref))) end(s);
      else if (!active().length) link.idle();
    },
    liveOf: table.liveOf,
    heldOf: table.heldOf,
    settled: table.settled,
    carries: (secret) => link.mode !== "fallback" && !onSockets.has(secret),
  };
}
