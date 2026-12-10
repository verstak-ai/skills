// The stop of a stop order and its end (graph @nks/nks-dev, nodes #7510, #7519, #12779): the
// seat stops as when the owner takes it off (stophold.ts), the harness's part is awaited where
// it confirms (orderhalt.ts), and a stopped main seat says the session's end before the
// outcome that ends the seat — the vest by the seat's token, which dies with the seat.
import { CFG } from "./config.ts";
import { liftCut } from "./endedseats.ts";
import { reportHoldEnd } from "./endreport.ts";
import { H } from "./holdstate.ts";
import { boundHeadless } from "./orchestra-headless-order.ts";
import { boundStop } from "./order-client.ts";
import { type Order } from "./orderack.ts";
import { awaitHalt, confirmsHalts, SILENT } from "./orderhalt.ts";
import { type OrderEntry } from "./orderjournal.ts";
import { stopSeatByOrder } from "./stophold.ts";
import { log } from "./streams.ts";

/**
 * The stop itself and the harness's part of it. Where the harness confirms (the OpenCode
 * plugin), stopped is its executed interrupt and its refusal is failed with its code; where it
 * cannot (the watchdog, pi), the stop is executed once the bridge gave the stop word and let
 * the seat go. A seat beside stops no agent: it goes alone. stopped names which of the three it
 * was: halt_confirmed, word_given, seat_beside.
 */
export async function stopOf(o: Order, entry: OrderEntry, cut: string[]): Promise<OrderEntry> {
  const confirms = confirmsHalts();
  const endClient = boundStop(o.standing_id);
  // A headless run of this daemon on the seat (#7522): its stop is its process tree gone.
  const headless = boundHeadless(o.standing_id);
  let seat: "main" | "beside" | null;
  try {
    seat = stopSeatByOrder(o.standing_id, o.by ?? "", o.id, o);
  } catch (e) {
    log(`stop order ${o.id}: the stop failed — ${(e as Error).message}`);
    return { ...entry, state: "failed", reason: "stop_failed" };
  } finally {
    liftCut(cut); // the stop is given: a seat stood again by its name is heard as usual
  }
  if (seat === null) return { ...entry, state: "unknown", reason: "seat_gone_before_stop" };
  if (seat === "beside") return { ...entry, state: "stopped", reason: "seat_beside" };
  if (headless) {
    const got = await headless();
    if (got.state === "failed") log(`stop order ${o.id}: the run's process — ${got.reason}`);
    return { ...entry, state: got.state, reason: got.reason };
  }
  if (!confirms) return { ...entry, state: "stopped", reason: "word_given" };
  const phase = await awaitHalt(o.id);
  const code = await endClient(phase);
  if (code === null) {
    const reason = phase?.startsWith("interrupt_confirmed_")
      ? `client_exited_${phase.slice("interrupt_confirmed_".length)}`
      : phase === "client_unbound"
        ? "client_exited"
        : "halt_confirmed";
    return { ...entry, state: "stopped", reason };
  }
  log(`stop order ${o.id}: the harness's stop — ${code}`);
  return code === SILENT
    ? { ...entry, state: "unknown", reason: SILENT }
    : { ...entry, state: "failed", reason: code };
}

/** The main seat's socket before the stop lets it go: its token says the end after. */
export const heldSocket = (): string | null => (CFG.satellite ? null : H.currentUrl);

/** A stopped main seat: the vest before the outcome ends the seat and its token (#12779). */
export async function sayStopEnd(
  socket: string | null,
  end: OrderEntry,
  by: string,
): Promise<void> {
  if (socket && end.state === "stopped" && end.reason !== "seat_beside")
    await reportHoldEnd(socket, by || "other");
}
