// A stop order on a parked seat (graph @nks/nks-dev, nodes #7519, #7518, #5042, #7493 v9; LAB run
// of 8.38.1, T8-live3: the order was laid 201, the park only let its socket go, the order stayed
// issued and the seat live on the board). The park is the seat's holder: it carries the order as
// a live bridge does (stoporder.ts) — accepted on disk and answered, the session's end said by the
// seat's own token (the vest, before the token dies with the seat, #12779), then the outcome
// stopped on disk and answered; the api's taking of the outcome ends the seat. The same id again
// answers the same outcome. Runs in the scope of the session that parked the seat: its config,
// its grant, its order journal.
import { apiBase } from "../shared/api/door.ts";
import { type Frame } from "../shared/channel.ts";
import { orderKey, positiveSeq, seatKey } from "../shared/public-address.ts";
import { reportHoldEnd } from "./endreport.ts";
import { answerOutcome, type Order, sendAck, windowEnd } from "./orderack.ts";
import { isTerminal, type OrderEntry, readOrder, writeOrder } from "./orderjournal.ts";
import { standingLog } from "./store.ts";
import { log } from "./streams.ts";

const str = (v: unknown): string => (typeof v === "string" ? v : "");

/** The order a stop frame carries, as stoporder.ts reads it; null — not one. */
export function frameOrder(f: Frame): Order | null {
  const id = orderKey(f);
  const standing = seatKey(f);
  if (!id || !standing || !positiveSeq(f.holder_gen)) return null;
  const span = f.ack_window_seconds;
  return {
    id,
    standing_id: standing,
    holder_gen: f.holder_gen,
    reason_code: str(f.reason_code),
    by: str(f.by),
    issued_at: str(f.issued_at),
    ...(typeof span === "number" ? { ack_window_seconds: span } : {}),
  };
}

/** Carry the order of a parked seat at `url`; the outcome entry, or null — not this seat's. */
export async function carryParked(
  url: string,
  standing: string,
  f: Frame,
): Promise<OrderEntry | null> {
  const o = frameOrder(f);
  if (!o || o.standing_id !== standing) {
    log(`parked seat ${standing}: a stop frame for another seat or without an order — ignored`);
    return null;
  }
  const known = readOrder(o.id);
  if (known && isTerminal(known.state)) {
    await answerOutcome(known);
    return known;
  }
  const base = apiBase(url);
  const at = Date.now();
  const entry: OrderEntry = {
    id: o.id,
    holder_gen: o.holder_gen,
    standing,
    state: "accepted",
    base,
    acked: false,
    at,
    pid: process.pid,
    until: windowEnd(o, at),
  };
  // accepted first, never overtaken by the outcome (orderack.ts).
  if (writeOrder(entry)) await sendAck(base, o.id, "accepted");
  await reportHoldEnd(url, o.by || "other");
  const end: OrderEntry = { ...entry, state: "stopped", reason: "parked_seat" };
  standingLog(`stop order ${o.id} for ${standing}: stopped (parked_seat)`);
  if (writeOrder(end)) await answerOutcome(end);
  else await sendAck(base, o.id, "stopped", "parked_seat");
  return end;
}
