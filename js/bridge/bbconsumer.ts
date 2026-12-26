// The bridge's own wake consumer on one seat's door (graph @nks/nks-dev, #4057, #13626):
// tells the BB thread what would wake a watchdog; yields to a local watchdog and takes
// back what it left undelivered (attached by bbwake.ts, bb run by bbtell.ts).
import { carryGraphMarks, noteSeen, seenIds } from "../shared/seen.ts";
import { staleOf } from "../shared/stalebatch.ts";
import { WakeFeed } from "../shared/wake.ts";
import { type WakeParts } from "../shared/wakeparts.ts";
import { type TellQueue } from "./bbtell.ts";
import { tellText } from "./bbtext.ts";
import { type ChannelEvent, type Door } from "./door.ts";
import { whenOrdersRead } from "./ordergate.ts";
import { log } from "./streams.ts";

/** How long a left watchdog has to re-arm before the bridge takes its frames over. */
const REGAIN_MS = 2_000;

export class BbWake {
  private readonly feed: WakeFeed;
  private readonly tap: (ev: ChannelEvent) => void;
  private readonly holds = (id: string): boolean => this.feed.holds(id);
  readonly door: Door;
  private readonly queue: TellQueue;
  private closed = false;
  /** The seat's stop was given: an ordinary word it cut goes back to no one. */
  private stopped = false;
  private replaying = true;
  private deferred = false;
  private regain: ReturnType<typeof setTimeout> | null = null;
  /** `onStop`: the attacher forgets this consumer (bbwake.ts). */
  private readonly onStop: (wake: BbWake) => void;
  constructor(door: Door, queue: TellQueue, onStop: (wake: BbWake) => void) {
    this.onStop = onStop;
    this.door = door;
    this.queue = queue;
    for (const k of seenIds(door.seenPath)) door.seen.add(k); // marks of an earlier watchdog
    this.feed = new WakeFeed({
      seenPath: () => door.seenPath,
      seen: door.seen,
      sink: {
        // A watchdog here (BB plugin or by hand) wakes by its exit: stand down, leave unmarked —
        // also in the grace after it left, where the next one re-arms and meets it in the ring.
        deliver: (lines, _ids, parts) => {
          if (door.clients.size > 0 || this.regain) {
            log(`bb wake: a watchdog listens at ${door.key} — it delivers, no tell`);
            this.deferred = true; // taken over when the last client leaves (regain)
            return false;
          }
          return lines.length ? this.tell(tellText([parts]), false, parts) : true; // else only marks
        },
        quiet: (ids) => ids.forEach((k) => noteSeen(door.seenPath, k, door.seen)),
        note: (text) => log(text),
      },
    });
    this.tap = (ev) => {
      // Frames arriving before a predecessor settles are picked up by the same ring replay.
      if (!this.replaying || ev.kind !== "frame" || ev.frame?.type !== "message") this.event(ev);
    };
    door.taps.add(this.tap);
    door.taken.add(this.holds);
    door.onGone.add(this.gone);
  }

  /** A client left after a stand-down: unless it re-arms within the grace (a watchdog after
   * its wake), the bridge replays what is still unmarked (died, or a short probe). */
  private readonly gone = (): void => {
    if (!this.deferred || this.closed || this.door.clients.size > 0 || this.regain) return;
    this.regain = setTimeout(() => {
      this.regain = null;
      if (this.closed || this.door.clients.size > 0) return;
      this.deferred = false;
      this.door.replay(this.tap);
    }, REGAIN_MS);
    this.regain.unref?.();
  };

  arm(): void {
    const replay = (): void =>
      whenOrdersRead(() => {
        if (this.closed) return;
        this.replaying = false;
        this.door.replay(this.tap);
      });
    const pending = this.queue.pending(this.door.key);
    if (pending) void pending.then(replay);
    else replay();
  }

  private tell(text: string, terminal = false, parts?: WakeParts): Promise<boolean> {
    return new Promise((done) =>
      this.queue.push({
        owner: this,
        text,
        ...(parts ? { parts } : {}),
        terminal,
        done: (delivered, gone) => {
          if (!delivered && parts && !this.door.closed && !this.stopped) {
            if (this.door.clients.size) this.deferred = true;
            setImmediate(() => {
              if (!this.door.closed)
                this.door.released.give([
                  ...parts.frames.map((frame) => ({ frame, raw: JSON.stringify(frame) })),
                  ...parts.raw.map((raw) => ({ frame: null, raw })),
                ]);
            });
          }
          if (gone) this.stop(false); // the thread is gone: no more wakes for this door
          done(delivered);
        },
      }),
    );
  }

  private event(ev: ChannelEvent): void {
    if (this.closed) return;
    carryGraphMarks(ev.frame, ev.marks);
    switch (ev.kind) {
      case "frame":
        return this.feed.frame(ev);
      case "stale": {
        const b = staleOf(ev, (k) => this.door.seen.has(k));
        if (b.text) log(b.text);
        for (const k of b.keys) noteSeen(this.door.seenPath, k, this.door.seen);
        break;
      }
      case "note":
        if (ev.batch) this.feed.markBatchHead();
        if (ev.text) log(ev.text);
        break;
      case "released":
        if (ev.own && !ev.ended && !ev.beside) {
          this.feed.close(true); // the last batch leaves before the release
          return this.stop(true);
        }
        return this.stop(false);
      case "handover":
      case "dead":
      case "evicted":
        return this.stop(false);
      case "stopped":
        this.stopped = true;
        this.queue.cut(this.door.key);
        this.stop(false);
        // Every door hears this event, but only the primary sends the terminal word.
        // Even a client still attaching receives stopped in Door.broadcast (#15184).
        if (ev.key === this.door.key && ev.text && !this.door.clients.size)
          void this.tell(ev.text, true);
        break;
      default:
        if (ev.kind === "alive" && ev.text) log(ev.text);
    }
  }

  /** Cancel ordinary work at the cut, keeping the tap for the terminal event. */
  discard(): void {
    this.feed.close(false);
    this.queue.drop(this);
  }

  /** Detach; `keepQueue` lets an already flushed tell finish (an own release). */
  stop(keepQueue = false): void {
    if (this.closed) return;
    this.closed = true;
    this.onStop(this);
    this.door.taps.delete(this.tap);
    this.door.taken.delete(this.holds);
    this.door.onGone.delete(this.gone);
    clearTimeout(this.regain ?? undefined);
    this.regain = null;
    if (!keepQueue) this.discard();
  }
}
