// One bb tell at a time per BB thread for the bridge's own wake (graph @nks/nks-dev,
// #4057, #13626): which bb and how it is called live in bbcli.ts, the consumer in bbconsumer.ts.
import { scoped } from "../shared/scope.ts";
import { type WakeParts } from "../shared/wakeparts.ts";
import { bbChildEnv, TELL_MODE, threadGone } from "./bbcli.ts";
import { tellText } from "./bbtext.ts";
import { type Door } from "./door.ts";
import { isCut } from "./endedseats.ts";
import { BB_RUN_TIMEOUT_MS, bbRun } from "./orchestra-bb.ts";
import { sleep } from "./store.ts";
import { log } from "./streams.ts";

/** A thread in one of these runs a turn, or is about to. */
const BUSY = new Set(["active", "starting", "stopping", "pending"]);
/** One wait for the turn's end; then the thread is looked at again. */
const WAIT_S = 60;
const LOOK_AGAIN_MS = 1_000;

/** Who asked for a tell: a wake consumer on one door. */
export interface TellOwner {
  readonly door: Pick<Door, "key">;
}

export interface Tell {
  owner: TellOwner;
  text: string;
  /** What the text was laid out from: a seat's gathered wakes are laid out together (#14555). */
  parts?: WakeParts;
  terminal: boolean;
  /** `gone` (optional): the thread is gone or archived, the owner detaches too. */
  done: (delivered: boolean, gone?: boolean) => void;
}

/**
 * Tells to one thread, one at a time, and only to a free thread (#14497): while its turn runs
 * the words wait here, not in BB's queue ahead of the human's, and a seat's leave as one
 * message. A terminal word goes at once, taking only its own seat's waiting words off (#14512).
 */
export class TellQueue {
  private readonly items: Tell[] = [];
  private readonly bin: string;
  private readonly thread: string;
  private running: { item: Tell; result: Promise<void>; abort: AbortController } | null = null;
  /** Looking whether the thread is free; `free` — its answer, good for one tell. */
  private looking: AbortController | null = null;
  private free = false;
  private stopped = false;
  constructor(bin: string, thread: string) {
    this.bin = bin;
    this.thread = thread;
  }

  push(item: Tell): void {
    if (this.stopped) return item.done(false, true);
    if (item.terminal) {
      const key = item.owner.door.key;
      this.dropWhere((w) => w.owner.door.key === key || isCut(w.owner.door.key));
      this.stopLooking();
      this.items.splice(this.items.filter((w) => w.terminal).length, 0, item);
    } else this.items.push(item);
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
    this.dropWhere((w) => w.owner === owner);
  }

  private dropWhere(gone: (item: Tell) => boolean): void {
    for (let i = this.items.length - 1; i >= 0; i--) {
      if (!gone(this.items[i])) continue;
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
    this.stopLooking();
    for (const item of this.items.splice(0)) item.done(false, gone);
  }

  private stopLooking(): void {
    this.looking?.abort();
    this.looking = null;
  }

  private bb(args: string[], signal: AbortSignal, timeoutMs = BB_RUN_TIMEOUT_MS) {
    return bbRun(this.bin, ["thread", ...args], undefined, timeoutMs, bbChildEnv(), signal);
  }

  /** Whether a turn runs in the thread; an unreadable answer is no turn — the tell itself says. */
  private async busy(signal: AbortSignal): Promise<boolean> {
    const res = await this.bb(["show", this.thread, "--json"], signal);
    if (res.code !== 0) return false;
    try {
      const status = (JSON.parse(res.out) as { thread?: { status?: unknown } })?.thread?.status;
      return BUSY.has(String(status));
    } catch {
      return false;
    }
  }

  private async look(): Promise<void> {
    const abort = new AbortController();
    this.looking = abort;
    while (this.items.length && !abort.signal.aborted && (await this.busy(abort.signal))) {
      const wait = ["wait", this.thread, "--status", "idle", "--timeout", `${WAIT_S}s`, "--json"];
      await this.bb(wait, abort.signal, (WAIT_S + 10) * 1000);
      if (!abort.signal.aborted) await sleep(LOOK_AGAIN_MS);
    }
    if (abort.signal.aborted) return;
    this.looking = null;
    this.free = this.items.length > 0;
    this.drain();
  }

  private drain(): void {
    if (this.running || this.stopped) return;
    if (this.items.length && !this.items[0].terminal && !this.free) {
      if (!this.looking) void this.look();
      return;
    }
    this.free = false;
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
    // What this seat gathered while the thread was busy goes with it.
    const batch = [item];
    while (!item.terminal && this.items[0]?.owner === item.owner && !this.items[0].terminal)
      batch.push(this.items.shift()!);
    const done = (delivered: boolean, gone?: boolean): void => {
      for (const one of batch) one.done(delivered, gone);
    };
    const laid = batch.flatMap((one) => one.parts ?? []);
    const words = batch.filter((one) => laid.length < 2 || !one.parts).map((one) => one.text);
    const text = [laid.length > 1 ? tellText(laid) : "", ...words].filter((t) => t.trim());
    const abort = new AbortController();
    const result = bbRun(
      this.bin,
      ["thread", "tell", this.thread, "--mode", TELL_MODE, "--message-file", "-", "--json"],
      text.join("\n\n"),
      BB_RUN_TIMEOUT_MS,
      bbChildEnv(),
      abort.signal,
    ).then((res) => {
      this.running = null;
      if (res.code === 0) {
        // Exit 0 is the delivery (sent or queued): the message is in the thread.
        done(true);
        return this.drain();
      }
      if (abort.signal.aborted) {
        done(false);
        return this.drain();
      }
      const said = `${res.err}\n${res.out}`;
      // Not marked: a later seat arm gets the frame from the ring.
      if (threadGone(said)) {
        done(false, true);
        log(`bb wake: thread ${this.thread} is gone or archived (${res.code}) — stopping`);
        return this.stop(true);
      }
      done(false);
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
