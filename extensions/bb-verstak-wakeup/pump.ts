import type { WakeOutbox, WatchBinding } from "./watcher.ts";

/** Retry schedule of a refused send; its last step is the cap (5 min). */
export const DEFAULT_RETRY_MS: readonly number[] = [2_000, 5_000, 15_000, 30_000, 60_000, 120_000, 300_000];

/** The wait after the n-th consecutive pass with a refused frame: never past the schedule's last step. */
export function retryDelay(failures: number, schedule: readonly number[] = DEFAULT_RETRY_MS): number {
  return schedule[Math.min(Math.max(failures, 0), schedule.length - 1)] ?? 300_000;
}

export interface PumpOptions {
  outbox: WakeOutbox;
  binding: WatchBinding;
  /** Resolves when BB accepted the frame (or the thread is gone); throws to keep it. */
  onWake: (binding: WatchBinding, payload: string) => Promise<void>;
  signal: AbortSignal;
  retryMs?: readonly number[];
  onFailure?: (message: string) => void;
}

/**
 * Hands a standing's kept frames to BB, oldest first, beside its watcher: a frame BB keeps
 * refusing stays in the outbox and is retried on a capped schedule (or at once when a new frame
 * arrives), while later frames go on past it — none dropped, none held up forever.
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

  /** A new frame is in the outbox. */
  kick(): void {
    this.kicked = true;
    this.wake?.();
  }

  private async run(): Promise<void> {
    const { outbox, binding, onWake, signal } = this.o;
    let failures = 0;
    while (!signal.aborted) {
      this.kicked = false;
      let refused = 0;
      for (const held of outbox.pending(binding.standingKey, binding.threadId)) {
        if (signal.aborted) return;
        try {
          await onWake(binding, held.payload);
          outbox.release(held.id);
        } catch (err) {
          refused += 1;
          this.o.onFailure?.(err instanceof Error ? err.message : String(err));
        }
      }
      if (refused === 0) failures = 0;
      if (this.kicked) continue;
      await this.pause(refused === 0 ? null : retryDelay(failures++, this.o.retryMs));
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
