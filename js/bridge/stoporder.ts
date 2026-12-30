// The owner's stop order (graph @nks/nks-dev, nodes #7509, #7510, #7519): it reaches the bridge
// by the socket's stop frame or by the open orders read on hello, and both meet here by order
// id. The frame is never the agent's. The order goes on disk, accepted is answered, the seat
// stops as when the owner takes it off (stophold.ts), the harness's part of the stop is awaited
// where the harness confirms it (orderhalt.ts), and the outcome is answered — never before the
// accepted's answer; the api's taking of the outcome ends the seat (stopped — as by itself).
// The same id again gives the same outcome, not a second stop. Every bridge that knows orders
// executes them, with or without the orchestrator's flag (#7513). Wired into hold.ts at load
// (session.ts).
import { STOP } from "../delivery/index.ts";
import { apiBase } from "../shared/api/door.ts";
import { words } from "../shared/lang.ts";
import { orderKey, positiveSeq, seatKey } from "../shared/public-address.ts";
import { noteEndedSeat } from "./endedseats.ts";
import { broadcast, notify } from "./hold.ts";
import { doors } from "./hold.ts";
import { type Frame, whenOrdered } from "./holdstate.ts";
import {
  answerOutcome,
  type Order,
  repeatLater,
  sendAck,
  TIMEOUT_MS,
  windowEnd,
} from "./orderack.ts";
import { fly } from "./orderflight.ts";
import { type Read, readOnHello } from "./ordergate.ts";
import { isTerminal, orderAt, type OrderEntry, readOrder, writeOrder } from "./orderjournal.ts";
import { readOpenOrders } from "./orderread.ts";
import { heardStop, holdsSeat } from "./stophold.ts";
import { heldSocket, sayStopEnd, stopOf } from "./stopof.ts";
import { sleep, standingLog } from "./store.ts";
import { log } from "./streams.ts";

/** Orders this process is executing or has executed (orderAt): a second arrival is the same order. */
const taken = new Set<string>();
const ACCEPT_CAP_MS = 2000;

const str = (v: unknown): string => (typeof v === "string" ? v : "");

function orderOf(frame: Frame): Order | null {
  const id = orderKey(frame);
  const standing = seatKey(frame);
  if (!id || !standing || !positiveSeq(frame.holder_gen)) return null;
  const span = frame.ack_window_seconds;
  return {
    id,
    standing_id: standing,
    holder_gen: frame.holder_gen,
    reason_code: str(frame.reason_code),
    by: str(frame.by),
    issued_at: str(frame.issued_at),
    ...(typeof span === "number" ? { ack_window_seconds: span } : {}),
    ...(str(frame.to_standing_id) ? { to_standing_id: str(frame.to_standing_id) } : {}),
    ...(str(frame.to_standing) ? { to_standing: str(frame.to_standing) } : {}),
  };
}

/** The journal refused an entry: loudly — to the log, the doors and the human. */
function journalRefused(id: string, outcome: boolean): void {
  const text = words(STOP).orderJournalRefused(id, outcome);
  log(text);
  broadcast({ kind: "note", text });
  notify("warning", { kind: "note", text });
}

/** The outcome on disk, then answered; a disk that refused it — answered once, no repeat. */
async function finish(end: OrderEntry): Promise<void> {
  standingLog(
    `stop order ${end.id} for ${end.standing}: ${end.state}${end.reason ? ` (${end.reason})` : ""}`,
  );
  if (writeOrder(end)) return answerOutcome(end);
  journalRefused(end.id, true);
  await sendAck(end);
}

async function execute(o: Order, base: string, framed: boolean): Promise<void> {
  const known = readOrder(base, o.id);
  if (known && (known.standing !== o.standing_id || known.holder_gen !== o.holder_gen)) return;
  if (known && isTerminal(known.state)) {
    log(`stop order ${o.id} again — the same outcome ${known.state}, no second stop`);
    return answerOutcome(known);
  }
  // The read lists every seat of the account: one this session does not hold is another's.
  const at = orderAt(base, o.id);
  if (taken.has(at) || (!framed && !holdsSeat(o.standing_id, false))) return;
  // The seat is held here under another holder: the order is not for this one — its own, or the
  // read after the next hello, takes it. A seat not held at all is refused (carry).
  const here = doors().filter((d) => d.standingId === o.standing_id);
  if (here.length && !here.some((d) => d.holderGen === o.holder_gen)) return;
  noteEndedSeat(o.standing_id); // held or not yet: a register move under way skips it (endedseats.ts)
  taken.add(at);
  return fly(base, o.id, (f) => carry(o, base, f));
}

async function carry(o: Order, base: string, f: { end: OrderEntry | null }): Promise<void> {
  const at = Date.now();
  const entry: OrderEntry = {
    id: o.id,
    standing: o.standing_id,
    holder_gen: o.holder_gen,
    state: "accepted",
    base,
    acked: false,
    at,
    pid: process.pid,
    until: windowEnd(o, at),
  };
  if (!holdsSeat(o.standing_id, true, o))
    return finish({ ...entry, state: "refused", reason: "seat_not_held" });
  // The order is this session's: what it stops gives nothing while accepted is answered (#7519).
  const cut = heardStop(o.standing_id, o);
  // accepted is the order on disk (#7510): not on disk — no accepted, the outcome goes alone.
  const kept = writeOrder(entry);
  if (!kept) journalRefused(o.id, false);
  const accepted = kept ? sendAck(entry) : null;
  // An api out of reach does not hold the stop longer than the cap…
  if (accepted) await Promise.race([accepted, sleep(ACCEPT_CAP_MS)]);
  const socket = heldSocket(); // the stop lets the seat go: its token now
  const end = (f.end = await stopOf(o, entry, cut));
  // …but the outcome never overtakes the accepted's answer or its timeout (orderack.ts); an
  // accepted the api takes later, past the outcome, is a harmless 200 idempotent_noop.
  await accepted;
  await sayStopEnd(socket, end, o.by ?? ""); // before the outcome ends the seat (#12779)
  await finish(end);
}

/**
 * One handler for both ways in: the stop frame (taken: true), and the socket's hello — the open
 * orders read; its answer comes after hello.standings named the seats' ids (hold.ts). The
 * socket's other frames wait for that read at their doors (ordergate.ts withheld).
 */
function onOrder(url: string, frame: Frame | null): boolean {
  const base = apiBase(url);
  if (frame?.type === "hello") {
    repeatLater(true); // a new socket — a new chance for outcomes the api has not taken
    const take = (orders: Order[]) => orders.map((o) => execute(o, base, false));
    const read = (...a: Parameters<Read>) => void readOpenOrders(base, take, ...a);
    readOnHello(read, TIMEOUT_MS);
    return false;
  }
  if (frame?.type !== "stop") return false;
  const o = orderOf(frame);
  if (!o) log(`stop frame without order_id or standing_id — ignored, not given to the agent`);
  else void execute(o, base, true);
  return true;
}

whenOrdered(onOrder);
