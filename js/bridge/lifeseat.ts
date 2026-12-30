// The seat a life check warned (case #1046; the frame — shared/seen.ts isLifeCheck): the frame
// names it by to_standing; one that carries only to_standing_id gets the name of the seat of this
// bridge with that id, so every reader (shared/frame-text.ts, the OpenCode plugin) names the
// same seat. An id of no seat here leaves the frame as it came: the text says the platform did
// not name it.
import { seatKey } from "../shared/public-address.ts";
import { normKarta } from "../shared/seat.ts";
import { isLifeCheck } from "../shared/seen.ts";
import { type Frame } from "./holdstate.ts";
import { extraPlaces, type Place, routeFrame } from "./places.ts";
import { secretaryAddress } from "./secretary-seat.ts";

export function nameWarnedSeat(frame: Frame | null, primary: Place): void {
  if (!frame || !isLifeCheck(frame)) return;
  if (typeof frame.to_standing === "string" && frame.to_standing) return;
  const id = typeof frame.to_standing_id === "string" ? frame.to_standing_id : "";
  const seat = id ? [primary, ...extraPlaces()].find((p) => p.door.standingId === id) : undefined;
  if (seat?.standing.name) frame.to_standing = seat.standing.name;
}

/** Resolve the recipient after routing, including handover replay (#15718). */
export function withSeatRealm(full: Frame | null, door: unknown, primary: Place): Frame | null {
  const seat = [primary, ...extraPlaces()].find((p) => p.door === door);
  if (full?.type !== "message" || !seat) return full;
  if (full.room) return full.realm ? full : { ...full, realm: seat.standing.realm };
  const kind = full.provenance?.from_seat_kind;
  if (
    kind === "service" ||
    (kind == null && seatKey(full.from) === secretaryAddress(seat.standing))
  ) {
    return {
      ...full,
      karta_seq: Number(normKarta(seat.standing.karta)),
      provenance: { ...full.provenance, from_seat_kind: "service" },
    };
  }
  return full;
}

/** routeFrame (places.ts), a life check named by its seat on the way (hold.ts). */
export function routeNamed(frame: Frame | null, primary: Place): ReturnType<typeof routeFrame> {
  nameWarnedSeat(frame, primary);
  return routeFrame(frame, primary);
}
