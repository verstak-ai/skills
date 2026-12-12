import type { ChannelEvent } from "../bridge/hold.ts";
import type { Frame } from "../shared/channel.ts";
import { digestSender } from "../shared/room-kinds.ts";
import { deliveryKeys, eventIn } from "../shared/seen.ts";
import type { Pile } from "./piles.ts";

type Digest = { frame: Frame; raw: string; hints?: string; child: boolean };
export function digestHolds(
  piles: Map<string, Pile>,
  occupied: (id: string) => boolean,
  note: (p: Pile | undefined, keys: string[]) => void,
  send: (id: string, value: Digest, p: Pile) => void,
) {
  const held = new Map<string, Map<string, Digest>>();
  function flush(id: string): void {
    const items = held.get(id);
    if (!items) return;
    held.delete(id);
    for (const value of items.values()) {
      const p = piles.get(`${value.child ? "child" : "root"}:${id}`);
      if (!p) continue;
      note(p, deliveryKeys(value.frame));
      send(id, value, p);
    }
  }
  return {
    offer(id: string, child: boolean, frame: Frame, ev: ChannelEvent): void {
      const key = `${child ? "child" : "root"}:${id}`;
      let p = piles.get(key);
      if (!p) {
        p = {
          session: id,
          child,
          held: [],
          riders: [],
          timer: null,
          pending: null,
          marks: new Set(),
        };
        piles.set(key, p);
      }
      if (eventIn(frame, (k) => p.marks.has(k))) return;
      let items = held.get(id);
      if (!items) held.set(id, (items = new Map()));
      const sender = digestSender(frame);
      const old = items.get(sender);
      if (old) note(p, deliveryKeys(old.frame));
      items.set(sender, { frame, raw: ev.raw ?? "", hints: ev.hints, child });
      if (!occupied(id)) flush(id);
    },
    flush,
    gone: (id: string) => held.delete(id),
    stop: () => held.clear(),
  };
}
