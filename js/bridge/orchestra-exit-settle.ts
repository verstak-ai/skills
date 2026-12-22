// A dsh run's exit before and after our own exit stop (graph @nks/nks-dev, #12863, #10995;
// case №6418 [397], LAB 09.12 on 8.24.0): a clean exit judges the sleep before any stop — an
// open share sleeps and no order goes out; our own client_exited stop that nobody alive could
// confirm (the order expired, or the api ended the seat with order_expired) is our end, not a
// hang in `stopping`.
import type { Run } from "./orchestra-runs.ts";
import { seatEndCause } from "./orchestra-seat-end.ts";
import { bbSleepable, dshSleepable } from "./orchestra-sleepable.ts";
import { stopLapsed } from "./orchestra-window.ts";

/** A clean dsh exit with no stop order of this life on the row (a continuation clears its
 * order): the sleep is judged first. Our own signal to the process (a continuation's no-session
 * window, #10995 rev 4) is no order on the seat: the turn completed, the sleep is judged too —
 * no stop order follows a gone process any more (#12941). */
export const cleanDshExit = (r: Run): boolean => dshSleepable(r) && !r.foreign_stop && !r.order_id;
export const cleanBbExit = (r: Run): boolean => bbSleepable(r) && !r.foreign_stop && !r.order_id;

/** The row's stop is our own exit stop on its own seat: recorded sent, or — a row of an
 * earlier build — its order among its own after the client's exit. */
const ownExitStop = (r: Run): boolean => {
  const last = r.sent?.[r.sent.length - 1];
  if (last) return last.reason === "client_exited" && last.seat === r.standing_id;
  return !!r.order_id && !!r.orders?.includes(r.order_id) && r.closed === "client_exited";
};

/** Our own exit stop of a gone dsh process that nobody confirmed: the order read expired, or —
 * its outcome never read (a restop re-took the same idempotent order) — past the window the
 * seat reads ended with order_expired. */
export async function ownStopExpired(
  base: string,
  token: string,
  r: Run,
  now = Date.now(),
): Promise<boolean> {
  if (!r.dsh?.exit || r.state !== "stopping" || r.foreign_stop || !ownExitStop(r)) return false;
  if (r.stop_outcome === "expired") return true;
  if (r.stop_outcome || !stopLapsed(r, now)) return false;
  return (await seatEndCause(base, token, r)) === "order_expired";
}
