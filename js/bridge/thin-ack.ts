import type { JsonRpcMessage } from "./types.ts";

/** Timers for requests awaiting the daemon's acknowledgement, including own replay calls. */
export function ackWatchdog(ms: number, expired: () => void) {
  const timers = new Map<string, ReturnType<typeof setTimeout>>();
  const key = (id: unknown) => JSON.stringify(id);
  const clear = (id: unknown) => {
    const k = key(id);
    const timer = timers.get(k);
    if (timer) clearTimeout(timer);
    timers.delete(k);
  };
  return {
    arm(msg: JsonRpcMessage) {
      if (msg.method === undefined || msg.id == null) return;
      const id = msg.id;
      clear(id);
      const timer = setTimeout(() => {
        timers.delete(key(id));
        expired();
      }, ms);
      timer.unref?.();
      timers.set(key(id), timer);
    },
    clear,
    clearAll() {
      for (const timer of timers.values()) clearTimeout(timer);
      timers.clear();
    },
  };
}
