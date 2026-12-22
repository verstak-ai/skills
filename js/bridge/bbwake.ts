// Native wake of a BB thread from the bridge (graph @nks/nks-dev, #4057): inside BB the
// thread stays blocked while a background `watchdog-exit` command runs, so a harness
// without notifications (agy, claude-code, codex without the app-server door) is woken by
// `bb thread tell` on its own thread instead. The bridge already holds the seat's door;
// this consumer reads the same events a watchdog would and tells only what would wake it.
// BB hands the thread's environment to the MCP bridge (BB_THREAD_ID, BB_CLI,
// BB_SERVER_URL, BB_HOST_DAEMON_PORT); the thread token is never forwarded.
import { frameId } from "../shared/wake.ts";
import { bbCli } from "./bbcli.ts";
import { BbWake } from "./bbconsumer.ts";
import { bbThread } from "./bbrun.ts";
import { queueFor, queues } from "./bbtell.ts";
import { notifiedClient } from "./client.ts";
import { type Door } from "./door.ts";
import { isCut } from "./endedseats.ts";
import { isOrchestraLaunch } from "./orchestra-launch.ts";
import { heldIds } from "./ordergate.ts";

/** Attached consumers by door: a door belongs to one session, so this crosses no scope. */
const attached = new WeakMap<Door, BbWake>();

/**
 * Attach the thread's wake consumer to a held seat's door: only a harness that is not
 * notified itself, not an orchestrator launch, under BB, with a runnable bb CLI. Idempotent.
 */
export function attachBbWake(door: Door): void {
  if (attached.has(door)) return;
  const thread = bbThread();
  const bin = bbCli();
  if (!thread || !bin || !bbWakePossible(door.key, bin)) return;
  const wake = new BbWake(door, queueFor(thread, bin), (w) => {
    if (attached.get(w.door) === w) attached.delete(w.door);
  });
  attached.set(door, wake);
  wake.arm();
}

/**
 * Whether this seat would be woken natively: under BB, by a harness that is not notified
 * itself, not an orchestrator launch, with a runnable bb CLI (`bin` may be resolved already).
 */
export function bbWakePossible(key: string | null, bin: string | null = bbCli()): boolean {
  return !!bin && !!bbThread() && !notifiedClient() && !(key && isOrchestraLaunch(key));
}

export function detachBbWake(door: Door): void {
  attached.get(door)?.stop(false);
}

export function cutBbWake(door: Door): void {
  const thread = bbThread();
  if (thread) queues.get(thread)?.cut(door.key);
  attached.get(door)?.discard();
}

/** Snapshot native replay debt before closing the doors; in-flight success still marks it. */
export function bbHandover(doors: Door[]): (put: (raw: string) => void) => Promise<void> {
  const thread = bbThread();
  const queue = thread ? queues.get(thread) : undefined;
  const gated = heldIds();
  const debt = doors
    .filter((door) => attached.has(door) && !isCut(door.key))
    .map((door) => ({
      door,
      frames: door.unmarkedMessages(gated),
      pending: queue?.pending(door.key),
    }));
  return async (put) => {
    for (const { door, frames, pending } of debt) {
      if (pending) await pending;
      for (const entry of frames) {
        if (!door.marks(frameId(entry))) put(entry.raw);
      }
    }
  };
}

/** Whether this door is woken natively: then no watchdog-exit is needed for it. */
export const bbWakeHeld = (door: Door | null | undefined): boolean => !!door && attached.has(door);
