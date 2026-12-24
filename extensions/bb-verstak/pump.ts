import { joinTexts, textOf, type JoinWakes } from "./parts.ts";
import type { WakeOutbox, WatchBinding } from "./watcher.ts";

/** Retry schedule of a refused send; its last step is the cap (5 min). */
export const DEFAULT_RETRY_MS: readonly number[] = [2_000, 5_000, 15_000, 30_000, 60_000, 120_000, 300_000];
/** How often a busy thread is looked at again; its idle event comes sooner (server.ts). */
const DEFAULT_HOLD_MS = 5_000;
/** One message to BB carries at most this much; a longer frame goes alone and is clipped (server.ts). */
export const MAX_WAKE_CHARS = 16_000;

/** The wait after the n-th consecutive pass with a refused frame: never past the schedule's last step. */
export function retryDelay(failures: number, schedule: readonly number[] = DEFAULT_RETRY_MS): number {
  return schedule[Math.min(Math.max(failures, 0), schedule.length - 1)] ?? 300_000;
}

const BUSY = new Set(["active", "starting", "stopping", "pending"]);
/** Rows BB is still going to dispatch; a finally failed one waits for nobody. */
const COMING = new Set(["waiting", "queued", "claimed", "scheduled", "failed_retrying"]);

/**
 * Whether a wake may go to the thread now (#14497): not into a running turn, and not behind an
 * earlier wake of this plugin still in the queue. Held here, frames never stand in BB's queue
 * ahead of the human's word, and leave as one message when the thread is free.
 */
export function threadFree(
  status: string,
  queue: ReadonlyArray<{ originPluginId: string | null; state: string }>,
  pluginId: string,
): boolean {
  return !BUSY.has(status) && !queue.some((r) => r.originPluginId === pluginId && COMING.has(r.state));
}

type Held = { id: number; payload: string };

/** Whole frames, oldest first, joined while they fit into one message. */
export function batches(held: readonly Held[], maxChars: number = MAX_WAKE_CHARS): Held[][] {
  const out: Held[][] = [];
  let size = 0;
  for (const h of held) {
    const last = out.at(-1);
    const length = textOf(h.payload).length;
    if (last && size + length + 2 <= maxChars) {
      last.push(h);
      size += length + 2;
    } else {
      out.push([h]);
      size = length;
    }
  }
  return out;
}

export interface PumpOptions {
  outbox: WakeOutbox;
  binding: WatchBinding;
  /** Resolves when BB accepted the message (or the thread is gone); throws to keep its frames. */
  onWake: (binding: WatchBinding, text: string, caption: string | null) => Promise<void>;
  /** One text of the kept wakes that go together (parts.ts). Absent — their texts in a row. */
  join?: JoinWakes;
  /** Whether the thread takes a wake now; false holds the frames here. Absent — always. */
  ready?: (binding: WatchBinding) => Promise<boolean>;
  signal: AbortSignal;
  retryMs?: readonly number[];
  holdMs?: number;
  onFailure?: (message: string) => void;
}

/** The last step of each thread's lane: seats of one thread have a pump each (#14513). */
const lanes = new Map<string, Promise<unknown>>();

/** One step at a time per thread: between the check and the send no other seat's pump looks. */
function inLane<T>(threadId: string, step: () => Promise<T>): Promise<T> {
  const turn = (lanes.get(threadId) ?? Promise.resolve()).then(step);
  const tail = turn
    .catch(() => undefined)
    .then(() => {
      if (lanes.get(threadId) === tail) lanes.delete(threadId);
    });
  lanes.set(threadId, tail);
  return turn;
}

/**
 * Hands a standing's kept frames to BB, oldest first, beside its watcher: while the thread is
 * busy they gather, then go as one message. A refused message is halved until the refused frame
 * is alone; that one stays in the outbox, retried by itself on a capped schedule, and the others
 * are joined again and go on past it.
 */
export class DeliveryPump {
  readonly done: Promise<void>;
  private readonly o: PumpOptions;
  private kicked = false;
  private wake: (() => void) | null = null;
  /** Frames BB refused alone: sent by themselves, out of the joined messages. */
  private readonly apart = new Set<number>();
  /** How many frames a joined message takes while a refused one is looked for. */
  private most = Infinity;

  constructor(o: PumpOptions) {
    this.o = o;
    this.done = this.run();
  }

  /** A new frame is in the outbox, or the thread became free. */
  kick(): void {
    this.kicked = true;
    this.wake?.();
  }

  private async run(): Promise<void> {
    const { signal } = this.o;
    let failures = 0;
    while (!signal.aborted) {
      this.kicked = false;
      const { refused, busy } = await this.pass();
      if (!refused && !busy) failures = 0;
      if (this.kicked) continue;
      if (busy) await this.pause(this.o.holdMs ?? DEFAULT_HOLD_MS);
      else await this.pause(refused ? retryDelay(failures++, this.o.retryMs) : null);
    }
  }

  /** Every kept frame once, until the thread is busy or BB refuses more than one new frame. */
  private async pass(): Promise<{ refused: boolean; busy: boolean }> {
    const { outbox, binding, onWake, ready, signal } = this.o;
    const tried = new Set<number>();
    let refused = false;
    let isolated = false;
    while (!signal.aborted) {
      const held = outbox.pending(binding).filter((h) => !tried.has(h.id));
      if (!held.length) {
        this.most = Infinity;
        break;
      }
      const known = this.apart.has(held[0].id);
      const unit = known
        ? [held[0]]
        : batches(held.filter((h) => !this.apart.has(h.id)))[0].slice(0, this.most);
      const step = { sending: false };
      try {
        const sent = await inLane(binding.threadId, async () => {
          if (signal.aborted || (ready && !(await ready(binding))) || signal.aborted) return false;
          const payloads = unit.map((h) => h.payload);
          const wake = this.o.join
            ? await this.o.join(payloads)
            : { text: joinTexts(payloads), caption: null };
          if (signal.aborted) return false;
          step.sending = true;
          await onWake(binding, wake.text, wake.caption);
          for (const h of unit) outbox.release(h.id);
          return true;
        });
        if (!sent) return { refused, busy: true };
        // A frame refused before is taken now: BB was refusing, not the frames — join them all again.
        if (known) this.apart.clear();
        this.most *= 2;
      } catch (err) {
        refused = true;
        this.o.onFailure?.(err instanceof Error ? err.message : String(err));
        // The thread was not read, or BB refuses one new frame after another: not the frame's fault.
        if (!step.sending || (isolated && !known)) break;
        if (unit.length > 1) {
          this.most = Math.floor(unit.length / 2);
          continue;
        }
        tried.add(unit[0].id);
        if (known) continue;
        isolated = true;
        this.apart.add(unit[0].id);
        this.most = Infinity;
      }
    }
    return { refused, busy: false };
  }

  /** Until a kick or the abort; `ms` also ends it. */
  private pause(ms: number | null): Promise<void> {
    const { signal } = this.o;
    if (signal.aborted) return Promise.resolve();
    return new Promise((resolve) => {
      const end = (): void => {
        if (timer) clearTimeout(timer);
        signal.removeEventListener("abort", end);
        this.wake = null;
        resolve();
      };
      const timer = ms === null ? null : setTimeout(end, ms);
      signal.addEventListener("abort", end, { once: true });
      this.wake = end;
    });
  }
}
