// (graph @nks/nks-dev, node #15406) A short frame blocks only its own subscription.
import type { Frame } from "../shared/channel.ts";
import { completeMessage, shortMessage } from "../shared/complete-message.ts";
import { deliveryKey } from "../shared/public-address.ts";
import { deliver, type Sub } from "./muxsub.ts";

type Ack = (f: Frame) => void;
const reading = new WeakMap<Sub, Promise<void>>();
async function one(s: Sub, f: Frame, ack: Ack) {
  const current = () =>
    s.live && !s.closed && s.sub === String(f.sub) && s.channel === String(f.channel_seq);
  if (!current()) return;
  let frame = f;
  if (shortMessage(f) && f.seq === s.nextSeq) {
    try {
      frame = await completeMessage(s.o.url, f);
      if (!current()) return;
    } catch {
      if (current()) {
        s.gap = f;
        s.o.onNote?.(`mux_gap ${deliveryKey(f)} sub=${s.sub} seq=${s.nextSeq}`);
      }
      return;
    }
  }
  if (deliver(s, frame)) ack(frame);
}
export function receive(s: Sub, f: Frame, ack: Ack): Promise<void> {
  if (f.type !== "message") {
    deliver(s, f);
    return Promise.resolve();
  }
  const next = (reading.get(s) ?? Promise.resolve())
    .then(() => one(s, f, ack))
    .catch(() => {
      s.o.onNote?.("mux_delivery_failed");
    });
  reading.set(s, next);
  return next;
}
