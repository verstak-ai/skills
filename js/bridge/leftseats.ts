// The seats a run's end left on the board, as a revoke by hand names them (graph @nks/nks-dev,
// #11232): a satellite's name repeats in one session (`.sub-1`) — the gone predecessor's seat and
// the live one at the same role — so a revoke by name is refused; by the seat's number
// (`standing=s<N>` in its graph) with its role it goes. The number is the one the satellite's
// bridge holds for its own seat.
import { seatArgs } from "../shared/public-address.ts";
import { type LeftSeat, normKarta } from "../shared/seat.ts";
import { canonRealm } from "./realms.ts";
import { type Standing } from "./transport.ts";

/** Seat ids by place, as the bridge knows them (hold.ts standingIdIn); none — by name only. */
export type SeatIds = Map<Standing, string | null>;

/** The revoke's target: the seat's public address where known, else its name. */
export const revokeTarget = (s: Standing, ids: SeatIds): Record<string, string> => {
  const id = ids.get(s);
  return id ? seatArgs(id) : { standing: s.name ?? "" };
};

export const leftSeats = (places: Iterable<Standing>, ids: SeatIds): LeftSeat[] =>
  [...places].map((s) => ({
    realm: canonRealm(s.realm),
    karta: normKarta(s.karta),
    name: s.name ?? "",
    id: ids.get(s) ?? null,
  }));
