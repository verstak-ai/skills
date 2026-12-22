// One bb tell at a time per BB thread for the bridge's own wake (graph @nks/nks-dev,
// #4057, #13626): which bb and how it is called live in bbcli.ts, the consumer in bbconsumer.ts.
import { scoped } from "../shared/scope.ts";
import { bbChildEnv, TELL_MODE, threadGone } from "./bbcli.ts";
import { type Door } from "./door.ts";
import { isCut } from "./endedseats.ts";
import { BB_RUN_TIMEOUT_MS, bbRun } from "./orchestra-bb.ts";
import { log } from "./streams.ts";

/** Who asked for a tell: a wake consumer on one door. */
export interface TellOwner {
  readonly door: Door;
}

export interface Tell {
  owner: TellOwner;
  text: string;
  terminal: boolean;
  /** `gone` (optional): the thread is gone or archived, the owner detaches too. */
  done: (delivered: boolean, gone?: boolean) => void;
}

/**
 * Tells to one thread, one at a time: a burst that arrives while a tell runs waits and
 * goes as its own message, never racing another process on the same thread.
 */
export class TellQueue {
  private readonly items: Tell[] = [];
  private readonly bin: string;
  private readonly thread: string;
  private running: { item: Tell; result: Promise<void>; abort: AbortController } | null = null;
  private stopped = false;
  constructor(bin: string, thread: string) {
    this.bin = bin;
    this.thread = thread;
  }

  push(item: Tell): void {
    if (this.stopped) return item.done(false, true);
    if (item.terminal) for (const waiting of this.items.splice(0)) waiting.done(false);
    this.items.push(item);
    this.drain();
  }

  /** Includes an in-flight tell from any predecessor door of this seat. */
  pending(key: string): Promise<void> | undefined {
    return this.running?.item.owner.door.key === key ? this.running.result : undefined;
  }

  cut(key: string): void {
    const running = this.running;
    if (!running || running.item.terminal) return;
    const runningKey = running.item.owner.door.key;
    if (runningKey === key || isCut(runningKey)) running.abort.abort();
  }

  /** A consumer left: its waiting messages are not delivered (their frames stay unmarked). */
  drop(owner: TellOwner): void {
    for (let i = this.items.length - 1; i >= 0; i--) {
      if (this.items[i].owner !== owner) continue;
      const [item] = this.items.splice(i, 1);
      item.done(false);
    }
  }

  /** The thread is gone: a later attach (a returned seat) takes a fresh queue. */
  get dead(): boolean {
    return this.stopped;
  }

  private stop(gone = false): void {
    this.stopped = true;
    for (const item of this.items.splice(0)) item.done(false, gone);
  }

  private drain(): void {
    if (this.running || this.stopped) return;
    const item = this.items.shift();
    if (!item) return;
    if (!item.terminal && isCut(item.owner.door.key)) {
      item.done(false);
      return this.drain();
    }
    if (!item.text.trim()) {
      item.done(true);
      return this.drain();
    }
    const abort = new AbortController();
    const result = bbRun(
      this.bin,
      ["thread", "tell", this.thread, "--mode", TELL_MODE, "--message-file", "-", "--json"],
      item.text,
      BB_RUN_TIMEOUT_MS,
      bbChildEnv(),
      abort.signal,
    ).then((res) => {
      this.running = null;
      if (res.code === 0) {
        // Exit 0 is the delivery (sent or queued): the message is in the thread.
        item.done(true);
        return this.drain();
      }
      if (abort.signal.aborted) {
        item.done(false);
        return this.drain();
      }
      const said = `${res.err}\n${res.out}`;
      // Not marked: a later seat arm gets the frame from the ring.
      if (threadGone(said)) {
        item.done(false, true);
        log(`bb wake: thread ${this.thread} is gone or archived (${res.code}) — stopping`);
        return this.stop(true);
      }
      item.done(false);
      log(
        `bb wake: bb thread tell ${this.thread} failed (${res.code}): ${said.trim().slice(0, 300)}; frames left unmarked`,
      );
      this.drain();
    });
    this.running = { item, result, abort };
  }
}

export const queues = scoped(() => new Map<string, TellQueue>());

export function queueFor(thread: string, bin: string): TellQueue {
  let queue = queues.get(thread);
  if (!queue || queue.dead) {
    queue = new TellQueue(bin, thread);
    queues.set(thread, queue);
  }
  return queue;
}
