// The wake state machine of a seat's listener (graph @nks/nks-dev, nodes #4469, #4881,
// #6081, #6574): events handed out by a bridge door become the text that wakes the doer,
// with the delivery marks to write once that text is delivered. Two listeners share it:
// watchdog-exit (its process exit is the delivery) and the bridge's own BB thread wake
// (bb thread tell is the delivery). The bridge replays its ring to every client that
// attaches, so a listener re-armed after a wake meets the frame it was woken on again.
// What "already delivered" means is a fact about THIS standing, kept next to its socket:
// the ids this seat has left on. A frame the ring replays that is not in it — one that
// arrived while nobody was attached — still wakes.
import { createHash } from "node:crypto";

import { WATCHDOG } from "../delivery/index.ts";
import { addressedToMine } from "./addressed.ts";
import { type Frame } from "./channel.ts";
import { batchLine, caseKey, frameToText, heldText, type Shown } from "./frame-text.ts";
import { words } from "./lang.ts";
import { openCardsText } from "./open-cards.ts";
import { deliveryKeys, eventIn, noteSeen } from "./seen.ts";
import { type WakeParts } from "./wakeparts.ts";

const W = () => words(WATCHDOG);

/** The id a frame is marked by; a frame without one by its raw text. */
export function frameId(ev: { frame?: Frame | null; raw?: string }): string {
  const id = ev.frame?.id;
  return typeof id === "string" && id
    ? id
    : `raw:${createHash("sha256")
        .update(ev.raw ?? "")
        .digest("hex")
        .slice(0, 16)}`;
}

/**
 * Where a burst goes: the listener's delivery. `deliver` resolves true once the text
 * reached the doer (the ids are then marked seen), false when it did not (nothing is
 * marked, the frame may come again from the ring). `quiet` marks ids that never wake
 * (a stale batch); `note` writes for the log, never the doer.
 */
export interface WakeSink {
  deliver: (lines: string[], ids: string[], parts: WakeParts) => boolean | Promise<boolean>;
  quiet: (ids: string[]) => void;
  note: (text: string) => void;
}

export interface WakeOptions {
  /** The delivered-memory file, read at mark time: the seat's memory may be adopted anew. */
  seenPath: () => string;
  /** Delivered memory in this process; marks of other writers are merged by the caller. */
  seen: Set<string>;
  sink: WakeSink;
  /** How long a burst is collected before it is delivered. */
  windowMs?: number;
  /** After a flush: watchdog-exit leaves (its exit is the delivery); a long-lived listener does not. */
  afterFlush?: () => void;
}

const WINDOW_MS = 200;

export class WakeFeed {
  private readonly seenPath: () => string;
  private readonly seen: Set<string>;
  private readonly sink: WakeSink;
  private readonly windowMs: number;
  private readonly afterFlush?: () => void;
  private head = false; // the current batch's head waits for its last frame
  private fresh = false; // the current batch has a frame not delivered before
  private block: { shown: Shown[]; ids: string[] } = { shown: [], ids: [] };
  private folded: string[] = []; // ids of folded addressed words of a run, marked with its line (#6081)
  private cases = new Set<string>(); // cases already introduced in the current batch
  // A count-only batch (#6574) does not wake: its head waits for the next wake-up, its
  // ids for that marking; if the listener dies, the undelivered comes again from the ring.
  private batch: Frame[] = []; // the current batch's frames, its count if it did not wake
  private readonly riders: Frame[][] = []; // count-only batches, as frames until a wake-up
  private readonly riderIds: string[] = [];
  private pendingGroups: Frame[][] = [];
  private pendingShown: Shown[] = [];
  private pendingRaw: string[] = [];
  private readonly pendingIds = new Set<string>();
  /** Handed to a delivery not answered yet: a replay of it is not delivered again. */
  private readonly handed = new Set<string>();
  private timer: ReturnType<typeof setTimeout> | null = null;

  constructor(o: WakeOptions) {
    this.seenPath = o.seenPath;
    this.seen = o.seen;
    this.sink = o.sink;
    this.windowMs = o.windowMs ?? WINDOW_MS;
    this.afterFlush = o.afterFlush;
  }

  private has(k: string): boolean {
    return this.seen.has(k) || this.pendingIds.has(k) || this.handed.has(k);
  }

  holds(id: string): boolean {
    return this.handed.has(id);
  }

  /** The batch head note came (roomstack.ts emitBatch): the frames that follow are one wake. */
  markBatchHead(): void {
    this.head = true;
  }

  /** One `frame` event of the door, exactly as a watchdog reads it. */
  frame(ev: {
    frame?: Frame | null;
    raw?: string;
    batch?: { at: number; of: number; fold?: number; folded?: true };
  }): void {
    const type = ev.frame?.type;
    if (type !== "message") {
      if (type === "hello" && ev.frame) this.sink.note(openCardsText(ev.frame));
      return this.sink.note(W().notWakeup(type));
    }
    const id = frameId(ev);
    const f = ev.frame ?? null;
    if (!ev.batch) {
      if (this.has(id)) return this.sink.note(W().seenEarlier(id));
      const raw = ev.raw ?? "";
      const one = f ? [{ frame: f, text: (w: boolean) => frameToText(f, raw, w) }] : [];
      return this.deliver(this.riders.splice(0), one, [id], f ? null : raw);
    }
    // A room batch (bridge, roomstack.ts) is one wake-up, printed as a block on the last
    // frame: the head over all its frames (#6574), lines only for the addressed seat.
    // A batch with nothing addressed does not wake: its head waits for the next one.
    if (ev.batch.at === 1) {
      this.batch = [];
      this.cases.clear(); // a case's intro goes with its first line in the batch
      this.block = { shown: [], ids: [] };
      this.fresh = false;
    }
    if (f) this.batch.push(f);
    if (this.has(id)) this.sink.note(W().seenEarlier(id));
    else {
      this.fresh = true;
      if (ev.batch.folded) this.folded.push(id);
      else if (!f || !addressedToMine(f)) this.riderIds.push(id, ...this.folded.splice(0));
      else {
        const first = !this.cases.has(caseKey(f));
        this.cases.add(caseKey(f));
        const fold = ev.batch.fold;
        this.block.shown.push({ frame: f, text: (w) => batchLine(f, fold, first, w) });
        this.block.ids.push(id, ...this.folded.splice(0));
      }
    }
    if (ev.batch.at < ev.batch.of) return;
    if (!this.fresh) this.head = false; // a batch of only delivered frames is a repeat: not counted
    if (!this.block.shown.length) {
      this.hold();
      return this.sink.note(W().unaddressed());
    }
    const groups = [...this.riders.splice(0), ...(this.head ? [this.batch] : [])];
    this.head = false;
    return this.deliver(groups, this.block.shown, this.block.ids);
  }

  /**
   * Deliver first, mark after (seen.ts deliveryKeys); the caller's delivery decides when.
   * Marking before the wake-up would lose the frame on a death in between.
   */
  private deliver(
    groups: Frame[][],
    shown: Shown[],
    ids: string[],
    raw: string | null = null,
  ): void {
    this.pendingGroups.push(...groups);
    this.pendingShown.push(...shown);
    if (raw !== null) this.pendingRaw.push(raw);
    const keys = [
      ...this.riderIds.splice(0),
      ...ids,
      ...shown.flatMap((s) => deliveryKeys(s.frame)),
    ];
    for (const k of keys) this.pendingIds.add(k);
    this.timer ??= setTimeout(() => {
      this.timer = null;
      this.flush();
      this.afterFlush?.();
    }, this.windowMs);
    this.timer.unref?.();
  }

  private hold(): void {
    if (this.head) this.riders.push(this.batch);
    this.riders.splice(0, Math.max(0, this.riders.length - 100)); // the oldest go: the count is bounded
    this.head = false;
  }

  /** Hand the collected burst to the sink; the ids are marked only when it is delivered. */
  flush(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    // A case shown more than once in this wake gets one shared count and header.
    const byCase = new Map<string, Frame[]>();
    for (const { frame } of this.pendingShown) {
      const room = frame.room as { seq?: unknown; id?: unknown; realm?: unknown } | undefined;
      const number = room?.seq ?? room?.id;
      if (number == null) continue;
      const key = JSON.stringify([room?.realm ?? frame.realm ?? "", number]);
      const group = byCase.get(key) ?? [];
      group.push(frame);
      byCase.set(key, group);
    }
    const counted = new Set(this.pendingGroups.flat());
    for (const group of byCase.values())
      if (group.length > 1) this.pendingGroups.push(group.filter((frame) => !counted.has(frame)));
    // The same wake as its frames, for a sink that lays out several at once (wakeparts.ts).
    const shown = this.pendingShown.map((s) => s.frame);
    const waiting = this.pendingGroups
      .flat()
      .filter((f) => shown.includes(f) || !eventIn(f, (k) => this.seen.has(k)));
    const parts = { frames: [...new Set([...waiting, ...shown])], raw: this.pendingRaw };
    const lines = [
      ...heldText(this.pendingGroups, (k) => this.seen.has(k), this.pendingShown),
      ...this.pendingRaw,
    ];
    const ids = [...this.pendingIds];
    this.pendingGroups = [];
    this.pendingShown = [];
    this.pendingRaw = [];
    this.pendingIds.clear();
    if (!ids.length) return; // nothing to deliver and nothing to mark
    for (const id of ids) this.handed.add(id);
    const settle = (ok: boolean): void => {
      for (const id of ids) this.handed.delete(id);
      if (ok) for (const id of ids) this.mark(id);
    };
    let res: boolean | Promise<boolean>;
    try {
      res = this.sink.deliver(lines, ids, parts);
    } catch {
      res = false;
    }
    if (typeof res === "boolean") settle(res);
    else res.then(settle, () => settle(false));
  }

  /** Write one delivery mark into the seat's memory. */
  private mark(id: string): void {
    noteSeen(this.seenPath(), id, this.seen);
  }

  /**
   * End of the listener: the burst window is dropped. `deliver` hands what was collected
   * first (an own release); else nothing pending is marked.
   */
  close(deliver = false): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    if (deliver) this.flush();
    this.pendingGroups = [];
    this.pendingShown = [];
    this.pendingRaw = [];
    this.pendingIds.clear();
    this.riders.length = 0;
    this.riderIds.length = 0;
    this.batch = [];
    this.block = { shown: [], ids: [] };
    this.folded = [];
    this.cases.clear();
    this.head = false;
    this.fresh = false;
  }
}
