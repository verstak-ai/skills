// (graph @nks/nks-dev, node #15406) The socket and dispatcher read the same delivery.
import { fullMessage } from "./api/channel.ts";
import type { Frame } from "./channel.ts";
import { addressed, caseAddress, deliveryKey, positiveSeq, seatKey } from "./public-address.ts";

export function normalizeMessage(message: Frame): void {
  const id = deliveryKey(message);
  if (!id || !addressed(message)) throw new Error("invalid_delivery_address");
  message.id = id;
  message.to_standing_id = seatKey(message.to);
  const room = message.room as { entry_id?: unknown } | undefined;
  if (positiveSeq(room?.entry_id)) message.entry_id = room.entry_id;
}

export const shortMessage = (f: Frame) =>
  f.incomplete === true || f.truncated === true || f.body === undefined;
export async function completeMessage(url: string, f: Frame): Promise<Frame> {
  if (!deliveryKey(f) || !positiveSeq(f.frame_seq) || !f.realm)
    throw new Error("invalid_delivery_address");
  const full = await fullMessage(url, f.realm, f.frame_seq);
  if (
    !full ||
    full.type !== "message" ||
    shortMessage(full) ||
    deliveryKey(full) !== deliveryKey(f) ||
    !addressed(full) ||
    (f.to != null && seatKey(full.to) !== seatKey(f.to)) ||
    (f.message_seq != null && f.message_seq !== full.message_seq) ||
    (f.room != null &&
      (!caseAddress(f.room) ||
        caseAddress(f.room) !== caseAddress(full.room) ||
        (f.room as { entry_id?: unknown }).entry_id !==
          (full.room as { entry_id?: unknown })?.entry_id))
  )
    throw new Error("frame_mismatch");
  return { ...full, seq: f.seq, sub: f.sub, body_read: "history" };
}
