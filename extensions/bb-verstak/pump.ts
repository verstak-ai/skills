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
    const added = h.payload.length + 2;
    if (last && size + added <= maxChars) {
      last.push(h);
      size += added;
    } else {
      out.push([h]);
      size = h.payload.length;
    }
  }
  return out;
}

export interface PumpOptions {
  outbox: WakeOutbox;
  binding: WatchBinding;
  /** Resolves when BB accepted the message (or the thread is gone); throws to keep its frames. */
  onWake: (binding: WatchBinding, payload: string) => Promise<void>;
  /** Whether the thread takes a wake now; false holds the frames here. Absent — always. */
  ready?: (binding: WatchBinding) => Promise<boolean>;
  signal: AbortSignal;
  retryMs?: readonly number[];
  holdMs?: number;
  onFailure?: (message: string) => void;
}

/**
 * Hands a standing's kept frames to BB, oldest first, beside its watcher: while the thread is
 * busy they gather, then go as one message. A refused message is retried frame by frame, so one
 * BB keeps refusing stays in the outbox on a capped schedule while later frames go on past it.
 */
export class DeliveryPump {
  readonly done: Promise<void>;
  private readonly o: PumpOptions;
  private kicked = false;
  private wake: (() => void) | null = null;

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
    const { outbox, binding, onWake, ready, signal } = this.o;
    let failures = 0;
    let single = false;
    while (!signal.aborted) {
      this.kicked = false;
      let refused = 0;
      let busy = false;
      let split = false;
      const held = outbox.pending(binding);
      for (const unit of single ? held.map((h) => [h]) : batches(held)) {
        try {
          if (ready && !(await ready(binding))) {
            busy = true;
            break;
          }
          if (signal.aborted) return;
          await onWake(binding, unit.map((h) => h.payload).join("\n\n"));
          for (const h of unit) outbox.release(h.id);
        } catch (err) {
          refused += 1;
          this.o.onFailure?.(err instanceof Error ? err.message : String(err));
          if (unit.length > 1) {
            split = true;
            break;
          }
        }
        if (signal.aborted) return;
      }
      if (split) {
        single = true;
        continue;
      }
      if (refused === 0) {
        failures = 0;
        if (!busy) single = false;
      }
      if (this.kicked) continue;
      if (refused > 0) await this.pause(retryDelay(failures++, this.o.retryMs));
      else await this.pause(busy ? (this.o.holdMs ?? DEFAULT_HOLD_MS) : null);
    }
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
