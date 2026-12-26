// Live local doors indexed for synthetic wake delivery to a seated plugin or watchdog (#15067).
import { runIn, type Scope } from "../shared/scope.ts";
import type { ChannelEvent, Door } from "./door.ts";
import { keyed, notify } from "./doorout.ts";
import { hasSessionOutput } from "./streams.ts";

export interface LiveDoor {
  readonly key: string;
  readonly standingId: string | null;
  readonly taps: ReadonlySet<unknown>;
  readonly closed: boolean;
  readyClients(): number;
  broadcast(ev: ChannelEvent): void;
}

const liveDoors = new Map<LiveDoor, Scope>();

export function notifyTaps(door: Door, out: ChannelEvent): void {
  for (const tap of door.taps) {
    try {
      tap(out);
    } catch {}
  }
}

export const registerDoor = (d: LiveDoor, scope: Scope): void => {
  liveDoors.set(d, scope);
};

export const unregisterDoor = (d: LiveDoor): void => {
  liveDoors.delete(d);
};

/** Whether `standingId` currently has a ready local client, tap, or MCP notifications/message listener (#15067). */
export function hasLiveDoor(standingId: string): boolean {
  for (const [d, scope] of liveDoors) {
    if (d.closed || d.standingId !== standingId) continue;
    if (d.readyClients() > 0 || d.taps.size > 0 || runIn(scope, () => hasSessionOutput()))
      return true;
  }
  return false;
}

/** Delivers a synthetic wake frame (carrying raw + text) to a ready local client, tap, or
 * MCP notifications/message listener (OpenCode/pi) on `standingId`. Never counts an attaching
 * socket or absent listener as delivered (#15067). */
export function sendWakeToSeat(standingId: string, text: string): boolean {
  for (const [d, scope] of liveDoors) {
    if (d.closed || d.standingId !== standingId) continue;
    const ev: ChannelEvent = { kind: "frame", key: d.key, raw: text, text };
    const hasLocal = d.readyClients() > 0 || d.taps.size > 0;
    const hasNotify = runIn(scope, () => hasSessionOutput());
    if (!hasLocal && !hasNotify) continue;
    if (hasLocal) d.broadcast(ev);
    if (hasNotify) runIn(scope, () => notify("info", keyed(d as Door, ev)));
    return true;
  }
  return false;
}
