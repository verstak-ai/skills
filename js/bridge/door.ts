// A seat's local door: its watchdog's grant-dir socket, frame ring and delivered memory (graph
// @nks/nks-dev, nodes #4230, #5838). One service socket per channel (hold.ts), one door per seat.
import { chmodSync, mkdirSync, unlinkSync, utimesSync } from "node:fs";
import { createServer, type Server, type Socket } from "node:net";
import { dirname } from "node:path";

import { DOOR } from "../delivery/index.ts";
import { type Frame } from "../shared/channel.ts";
import { foldedGraph, isGraphInbox } from "../shared/graph-inbox.ts";
import { words } from "../shared/lang.ts";
import { bindScope, currentScope } from "../shared/scope.ts";
import {
  deliveryKeys,
  foldedTacts,
  type Marks,
  noteSeen,
  seenIds,
  splitBatch,
} from "../shared/seen.ts";
import { type BatchBody } from "../shared/stalebatch.ts";
import {
  keyFilePathOf,
  privateDirProblem,
  seenFilePathOf,
  shortSocketDir,
  socketPathOf,
  standingsDirOf,
} from "../shared/standings.ts";
import { frameId } from "../shared/wake.ts";
import { Backlog } from "./backlog.ts";
import { CFG } from "./config.ts";
import { ReleasedFrames, unmarkedMessages } from "./door-released.ts";
import { notifyTaps, registerDoor, unregisterDoor } from "./door-wake.ts";
import { closeServerKeeping, stampOf, unlinkOwned, writeOwned } from "./doorfiles.ts";
import { HintAsks } from "./doorhints.ts";
import { marksOf } from "./fanout.ts";
import { GraphRetirements } from "./graph-retirements.ts";
import { stampHints } from "./hints.ts";
import { formerKeysOf } from "./holdrecord.ts";
import { cutFor, heldIds, whenOrdersRead } from "./ordergate.ts";
import { countOnly, emitBatch, RoomBatch } from "./roomstack.ts";
import { StaleBurst } from "./stale.ts";
import { log } from "./streams.ts";
import { sweepStale } from "./sweep.ts";

const RING = 20; // frames a late-attaching client gets retroactively

/** Key of a standing without a seat — the socket from the environment (hold.ts keyFor). */
export const ENV_KEY = "env";

export interface ChannelEvent {
  // held — the bridge took the socket (OpenCode plugin holding, #5140); backlog — a wake batch; lost — hearing lost, resumed — seat returned without the agent's move (both synthesized by the plugin, #5366);
  // seat_result — a seat the bridge settled, return_failed — a return that did not happen (both synthesized by the plugin): the first opens no turn, the second is a word to the session
  // handover — the machine daemon hands the seat to a successor: the door reopens at the same path (watchdog/client.ts)
  // stopped — the owner took the seat off (4001, #7439): every holder stops, nothing wakes or reconnects
  // prettier-ignore
  kind: "attached" | "frame" | "note" | "dead" | "alive" | "evicted" | "stale" | "released" | "held" | "backlog" | "lost" | "resumed" | "seat_result" | "return_failed" | "handover" | "beside" | "beside-gone" | "stopped" | "asks";
  key?: string;
  raw?: string;
  frame?: Frame | null;
  text?: string;
  code?: number;
  version?: string;
  buffered?: number;
  /**
   * kind="attached": this seat's delivered-memory file — the watchdog reads it instead of
   * deriving the path (it does not know the server).
   */
  seen?: string;
  /** kind="stale": frames received while unheard or replayed, judged by the watchdog (shared/stalebatch.ts); kind="backlog": shown frames by received_at. */
  frames?: Frame[];
  /** Batch or frame delivery keys, including superseded graph events; written only by the actual giver. */
  marks?: string[];
  /**
   * kind="stale"/"backlog": the text's parts, so a giver holding counts of a shown case puts
   * them into the batch (shared/stalebatch.ts batchBodyText, #9654); absent from an older bridge.
   */
  body?: BatchBody;
  /** kind="stale" from an older bridge: marks beyond the shown frames (watchdog/client.ts staleOf). */
  unshown?: string[];
  /** kind="held": the held seat — the OpenCode plugin seats a child session as satellite by it (#6002). */
  place?: { realm: string; karta: string; name: string };
  /** kind="held": this bridge understands the provisional replacement rule (#7972). */
  provisional?: boolean;
  /** kind="held": true for service/internal transitions, false for the explicit caller. */
  automatic?: boolean;
  /** kind="backlog": frames pending per hello. */
  pending?: number;
  /**
   * kind="frame" from a room batch (roomstack.ts): position `at` of `of`; the batch is one wake.
   * Asides folding (#6081, foldAsides): folded — merged into the next frame's line;
   * fold — how many words of the run this frame's line closes.
   */
  batch?: { at: number; of: number; fold?: number; folded?: true };
  /** kind="released": released by this session's own close or revoke — the watchdog exits without alarm (#6638). */
  own?: true;
  /**
   * kind="released": the agent's session ended (the harness's word, a satellite's end; graph
   * @nks/nks-dev, node #11359) — the end gate: a watchdog leaves at once and opens no turn more.
   */
  ended?: true;
  /**
   * kind="released": a seat beside taken off by another (standing_ended, #7504) — forgotten,
   * the main seat holds: the seat's watchdog neither wakes the doer nor leaves.
   */
  beside?: true;
  /**
   * kind="frame" (a message), "backlog", "stale": the session's missed hints at the send, one
   * block that closes the wake's text (hints.ts); absent — none open, or an older bridge.
   */
  hints?: string;
  /**
   * kind="asks", the door's first word to an attaching client: it reads its clients — one that
   * shows the hints says so (hints.ts), and the ring waits for that answer.
   */
  hintsAsked?: true;
  /** kind="stopped": the close reason as the service named it (`revoked:person`, `revoked:self`). */
  reason?: string;
  /**
   * kind="stopped" by a stop order (stoporder.ts): its id — a client that declared the halts
   * capability answers method("halted") with it once the harness's stop is executed (orderhalt.ts).
   */
  order?: string;
}

export interface DoorHooks {
  /** A local client attached: the watchdog is back at the seat. */
  onAttach: () => void;
  /** An event a late attacher must learn rather than read as silence (seat taken). */
  lateEvent: () => ChannelEvent | null;
  /** The local socket did not come up: a word to the doer. */
  onError: (text: string) => void;
}

export class Door {
  readonly key: string;
  readonly clients = new Set<Socket>();
  /** Called when a local client leaves (bbwake.ts takes over what it did not deliver). */
  readonly onGone = new Set<() => void>();
  /**
   * In-process readers of what this door gives out (the bridge's own wake consumers, not
   * local clients): they hear every event a watchdog socket would, without a socket.
   */
  readonly taps = new Set<(ev: ChannelEvent) => void>();
  readonly taken = new Set<(id: string) => boolean>();
  /** Its clients' word on the missed hints, and the ring's wait for it (doorhints.ts). */
  readonly hints = new HintAsks();
  /** Clients attached while the orders read after a hello is not through: their ring waits for it (ordergate.ts). */
  private readonly attaching = new Set<Socket>();
  readonly released = new ReleasedFrames(
    this.clients,
    this.attaching,
    (id) => this.marks(id),
    this,
  );
  readonly ring: { raw: string; frame: Frame | null }[] = [];
  /** Delivered frames — the same memory the exit watchdog reads (../shared/seen.ts). */
  seen: Set<string>;
  /** The bridge's memory plus the .seen file written by whoever delivered the frame. */
  readonly marks: Marks = (k) => marksOf(this.seen, this.seenPath)(k);
  /** Stale and wake batches are per seat (#5838). */
  readonly stale = new StaleBurst(this.marks, () => this.key);
  readonly backlog = new Backlog(this.marks, () => this.key);
  /** Room batch for watchdogs, not notification clients (roomstack.ts, #5851). */
  readonly roomBatch = new RoomBatch(this.marks);
  /** Platform seat id (hello standings[].standing_id): a frame finds its door by it. */
  standingId: string | null = null;
  holderGen?: number;
  /** Seat address @handle:name — from hello, or derived from the main seat's handle for a seat beside. */
  address: string | null = null;
  /** address derived by the bridge, not named by hello. */
  addressDerived = false;
  /** Why the local socket did not come up; null — up or still coming up. */
  listenError: string | null = null;
  /** Closed: its seat is released — a frame held for it goes to no one (ordergate.ts giveOut). */
  closed = false;
  /** Closed for a daemon handover, its seat going on at the successor: held frames are spooled. */
  handedOver = false;
  private server: Server | null = null;
  private freshen: ReturnType<typeof setInterval> | null = null;
  /** Stamps of the .key and .sock this door laid (doorfiles.ts): close removes only those. */
  private stamps: { key: string | null; sock: string | null } = { key: null, sock: null };
  private readonly hooks: DoorHooks;
  // Captured from the opening session's scope: the door may be closed from another scope (daemon exit).
  private readonly authDir: string;
  private readonly serverUrl: string;
  /**
   * The seat's earlier keys (holdcanon.ts): an earlier build's watchdog, alive across the
   * daemon change, attaches by such a key's socket path. No .key file: a watchdog without
   * a key would read two seats.
   */
  private readonly aliases: string[];
  private aliasServers: { path: string; srv: Server; stamp: string | null }[] = [];
  private readonly retirements: GraphRetirements;
  private readonly blockedGraph: { raw: string; frame: Frame }[] = [];
  private retirementError = false;

  constructor(key: string, hooks: DoorHooks) {
    this.key = key;
    this.aliases = key === ENV_KEY ? [] : formerKeysOf(key);
    this.hooks = {
      onAttach: bindScope(hooks.onAttach),
      lateEvent: bindScope(hooks.lateEvent),
      onError: bindScope(hooks.onError),
    };
    this.authDir = CFG.authDir;
    this.serverUrl = CFG.serverUrl;
    this.seen = seenIds(this.seenPath);
    this.retirements = new GraphRetirements(this.seenPath);
  }
  /** Receipt reconciliation precedes even a room copy of an old graph event. */
  approveGraph(raw: string, frame: Frame | null): boolean {
    if (frame && isGraphInbox(frame) && this.blockedGraph.length) {
      if (!this.blockedGraph.some((h) => h.frame === frame)) this.blockedGraph.push({ raw, frame });
      return false;
    }
    try {
      return this.retirements.accept(frame);
    } catch (e) {
      if (!this.retirementError)
        this.hooks.onError(`graph retirement unavailable: ${(e as Error).message}`);
      this.retirementError = true;
      if (frame && isGraphInbox(frame)) {
        if (!this.blockedGraph.some((h) => h.frame === frame))
          this.blockedGraph.push({ raw, frame });
        return false;
      }
      return true; // a broken graph ledger must not block ordinary words
    }
  }
  /** A seat keeps its delivered memory per server beyond the bridge; the "env" standing's memory dies with it. */
  get persistent(): boolean {
    return this.key !== ENV_KEY;
  }
  get seenPath(): string {
    return seenFilePathOf(this.authDir, this.key, this.persistent ? this.serverUrl : "");
  }
  get socketPath(): string {
    return socketPathOf(this.authDir, this.key);
  }
  /** The socket at the path is this door's, not one a successor laid over it. */
  get ownsSocket(): boolean {
    return !!this.stamps.sock && stampOf(this.socketPath) === this.stamps.sock;
  }
  get superseded(): boolean {
    const now = stampOf(keyFilePathOf(this.authDir, this.key));
    return !!this.stamps.key && !!now && now !== this.stamps.key;
  }
  push(raw: string, frame: Frame | null): void {
    this.ring.push({ raw, frame });
    if (this.ring.length > RING) this.ring.shift();
  }
  /** Message debt can outlive the socket that accepted it. Do not copy its hello. */
  unmarkedMessages(excluded: ReadonlySet<string> = new Set()): { raw: string; frame: Frame }[] {
    return unmarkedMessages(
      [...this.released.read(), ...this.ring, ...this.blockedGraph],
      excluded,
      this.marks,
      this,
    );
  }
  /** Connected local clients past the initial attach gate (#15067). */
  readyClients = (): number => [...this.clients].filter((c) => !this.attaching.has(c)).length;
  broadcast(ev: ChannelEvent): void {
    const out = stampHints(ev); // a wake: the hints still open (hints.ts), stamped once
    // BB decides whether to send the terminal word after failed writers leave (#15184).
    if (ev.kind !== "stopped") notifyTaps(this, out);
    for (const c of this.clients) {
      // A client waiting for its ring gets a frame with it — only a hello reaches here while the gate
      // is closed, and the ring holds it; what the gate holds comes after the ring (ordergate.ts).
      if (ev.kind === "frame" && this.attaching.has(c)) continue;
      try {
        if (ev.kind === "stopped" && (c.destroyed || c.writableEnded)) throw new Error("closed");
        c.write(JSON.stringify(out) + "\n");
      } catch {
        this.clients.delete(c);
        for (const fn of this.onGone) fn();
      }
    }
    if (ev.kind === "stopped") notifyTaps(this, out);
  }
  /** A new listener gets only undelivered frames, then joins live delivery. */
  replay(put: (ev: ChannelEvent) => void, attached?: (buffered: number) => void): void {
    // The delivering client marks the ring (the file is reread). Frames held in a room
    // batch or at the gate come with that batch; a superseded tact is folded (#6569).
    const debt = this.released.read();
    const ids = new Set(debt.map(frameId));
    const all = [...debt, ...this.ring.filter((entry) => !ids.has(frameId(entry)))];
    const folded = foldedTacts(all.map((r) => r.frame));
    for (const f of folded) if (f.id) noteSeen(this.seenPath, String(f.id), this.seen);
    const gated = heldIds();
    const candidates = all
      .filter(
        ({ frame, raw }) =>
          frame?.type !== "message" ||
          (!folded.has(frame) &&
            ![...this.taken].some((holds) => holds(frameId({ frame, raw }))) &&
            !this.marks(String(frame.id ?? "")) &&
            !this.roomBatch.holds(frame) &&
            !gated.has(String(frame.id ?? ""))),
      )
      .concat(this.roomBatch.takeGraph(), this.blockedGraph.splice(0))
      .filter(({ frame }) => !cutFor(this, frame));
    let waiting = candidates.filter(({ raw, frame }) => this.approveGraph(raw, frame));
    if (this.blockedGraph.length) {
      // A failed newer update must never let the older ring copy escape instead.
      for (const h of candidates)
        if (h.frame && isGraphInbox(h.frame) && !this.blockedGraph.some((b) => b.frame === h.frame))
          this.blockedGraph.push({ raw: h.raw, frame: h.frame });
      waiting = waiting.filter((h) => !isGraphInbox(h.frame));
    } else this.retirementError = false;
    const msgs = waiting.flatMap(({ frame }) => (frame?.type === "message" ? [frame] : []));
    // Folding retires only the old frame id: the kept copy's event is not delivered yet.
    for (const f of foldedGraph(msgs)) if (f.id) noteSeen(this.seenPath, String(f.id), this.seen);
    const kept = new Set<Frame | null>(splitBatch(msgs, Infinity, this.marks).kept);
    const backlog = waiting.filter(({ frame }) => frame?.type !== "message" || kept.has(frame));
    attached?.(backlog.length);
    // Case entries not addressed to the seat go first as one counted batch (#6574).
    const counts = backlog.filter((h): h is { raw: string; frame: Frame } => countOnly(h.frame));
    const send = (ev: ChannelEvent): void => put(stampHints(ev));
    if (counts.length) emitBatch(counts, send);
    for (const { raw, frame } of backlog) {
      if (!countOnly(frame)) send({ kind: "frame", raw, frame, marks: deliveryKeys(frame) });
    }
  }
  open(): void {
    const path = this.socketPath;
    const key = this.key;
    const authDir = this.authDir;
    mkdirSync(standingsDirOf(authDir), { recursive: true, mode: 0o700 });
    if (process.platform !== "win32" && dirname(path) === shortSocketDir()) {
      const bad = privateDirProblem(dirname(path));
      if (bad) {
        this.listenError = bad;
        this.hooks.onError(words(DOOR).privateDir(bad));
        return;
      }
    }
    sweepStale(authDir, key);
    registerDoor(this, currentScope());
    this.stamps = { key: writeOwned(keyFilePathOf(authDir, key), key + "\n"), sock: null };
    if (process.platform !== "win32") {
      try {
        unlinkSync(path);
      } catch {}
    }
    const gone = bindScope((sock: Socket): void => {
      this.clients.delete(sock);
      this.attaching.delete(sock);
      this.hints.gone(sock);
      for (const fn of this.onGone) fn();
    });
    const onClient = bindScope((sock: Socket) => {
      this.clients.add(sock);
      sock.on("close", () => gone(sock));
      sock.on("error", () => gone(sock));
      this.hints.listen(sock);
      this.hooks.onAttach();
      this.hints.ask(sock); // whether it shows the hints — before the ring (doorhints.ts)
      // While the gate is closed the ring waits, then goes before what the gate held (ordergate.ts).
      this.attaching.add(sock);
      whenOrdersRead(() => replay(sock));
    });
    const replay = (sock: Socket): void => {
      this.attaching.delete(sock);
      if (this.closed || sock.destroyed) return;
      this.replay(
        (ev) => void sock.write(JSON.stringify(ev) + "\n"),
        (buffered) =>
          void sock.write(
            JSON.stringify({ kind: "attached", key, buffered, seen: this.seenPath }) + "\n",
          ),
      );
      // Seat taken and the watchdog re-armed: silence would read as hearing.
      const late = this.hooks.lateEvent();
      if (late) sock.write(JSON.stringify(late) + "\n");
    };
    const srv = createServer(onClient);
    srv.on("error", (e) => {
      this.listenError = e.message;
      this.hooks.onError(words(DOOR).listenFailed(e.message));
    });
    srv.listen(
      path,
      bindScope(() => {
        if (process.platform !== "win32") {
          try {
            chmodSync(path, 0o600);
          } catch {}
        }
        this.stamps.sock = stampOf(path);
        log(`standing socket held; local listeners attach at ${path}`);
        // Keep /tmp cleaners (macOS: 3 days without access) off a long watch's socket.
        if (dirname(path) === shortSocketDir()) {
          const touch = (): void => {
            const now = new Date();
            const mine = stampOf(path) === this.stamps.sock;
            for (const p of mine ? [dirname(path), path] : [dirname(path)])
              try {
                utimesSync(p, now, now);
              } catch {}
          };
          this.freshen = setInterval(touch, 6 * 3600_000);
          this.freshen.unref?.();
        }
      }),
    );
    this.server = srv;
    for (const alias of this.aliases) this.listenAlias(socketPathOf(authDir, alias), onClient);
  }

  /** One more path to the same door: an earlier key's socket, clients and ring shared. */
  private listenAlias(path: string, onClient: (sock: Socket) => void): void {
    if (process.platform !== "win32") {
      if (dirname(path) === shortSocketDir() && privateDirProblem(dirname(path))) return;
      try {
        unlinkSync(path);
      } catch {}
    }
    const a = { path, srv: createServer(onClient), stamp: null as string | null };
    a.srv.on("error", (e) => log(`earlier key's door ${path} not up: ${e.message}`));
    a.srv.listen(
      path,
      bindScope(() => {
        if (process.platform !== "win32") {
          try {
            chmodSync(path, 0o600);
          } catch {}
        }
        a.stamp = stampOf(path);
      }),
    );
    this.aliasServers.push(a);
  }
  flushBatches(): void {
    this.backlog.flushNow();
    this.roomBatch.flushNow();
  }
  /** The owner's stop (stophold.ts): unsent batches are dropped, not flushed; how many frames. */
  dropBatches(): number {
    const blocked = this.blockedGraph.splice(0).length;
    const released = this.released.clear();
    try {
      this.retirements.clear();
    } catch (e) {
      this.hooks.onError(`graph retirement stop failed: ${(e as Error).message}`);
    }
    return this.backlog.drop() + this.roomBatch.drop() + blocked + released;
  }
  /** Close the door: clients, server, key and socket files. Idempotent (#5831). */
  close(): void {
    // An undelivered batch goes out now rather than being lost silently; then the door is closed.
    this.flushBatches();
    this.closed = true;
    unregisterDoor(this);
    this.stale.drop();
    for (const c of this.clients) {
      try {
        c.end();
      } catch {}
    }
    this.clients.clear();
    this.taps.clear();
    this.taken.clear();
    this.released.clear();
    this.hints.clear();
    if (this.freshen) clearInterval(this.freshen);
    const srv = this.server;
    this.server = null;
    const shut = (): void => {
      try {
        srv?.close();
      } catch {}
    };
    // Only own files: a successor of the same seat may sit at the same path (doorfiles.ts).
    // A socket not up yet (no stamp) is closed as is.
    if (process.platform === "win32" || !this.stamps.sock) shut();
    else closeServerKeeping(this.socketPath, this.stamps.sock, shut);
    for (const a of this.aliasServers.splice(0)) {
      const end = (): void => {
        try {
          a.srv.close();
        } catch {}
      };
      if (process.platform === "win32" || !a.stamp) end();
      else closeServerKeeping(a.path, a.stamp, end);
    }
    unlinkOwned(keyFilePathOf(this.authDir, this.key), this.stamps.key);
    this.stamps = { key: null, sock: null };
    if (!this.persistent) {
      try {
        unlinkSync(this.seenPath);
      } catch {}
      try {
        unlinkSync(this.retirements.path);
      } catch {}
    }
    this.ring.length = 0;
  }
}
