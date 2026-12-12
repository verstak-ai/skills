/** Hold harness calls until the new session's own requests have answered. */
export function thinGate(ms: number, log: (message: string) => void, release: () => void) {
  const pending = new Set<string>();
  let timer: ReturnType<typeof setTimeout> | null = null;
  const open = (key?: string) => {
    if (key) pending.delete(key);
    else pending.clear();
    if (pending.size) return;
    if (timer) clearTimeout(timer);
    timer = null;
    release();
  };
  return {
    get size() {
      return pending.size;
    },
    open,
    close(key: string) {
      pending.add(key);
      timer ??= setTimeout(() => {
        timer = null;
        if (!pending.size) return;
        log(
          `the new session did not answer the bridge's own calls in ${ms}ms — letting calls through`,
        );
        open();
      }, ms);
    },
    forget() {
      pending.clear();
      if (timer) clearTimeout(timer);
      timer = null;
    },
  };
}
import { DAEMON_ENV, NO_DAEMON_ENV } from "../shared/seam.ts";

/** Thin bridge on: the default unless a switch is set. */
export function daemonWanted(): boolean {
  if (process.env[DAEMON_ENV]?.trim() === "0") return false;
  const off = process.env[NO_DAEMON_ENV]?.trim();
  return !off || off === "0";
}
