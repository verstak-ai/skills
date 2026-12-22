// A parked seat handed to a continuation (graph @nks/nks-dev, nodes #13573, #12741, #12946,
// #7493 v9): the park lets the socket go so the continuation returns by the hold record. Until that
// continuation holds the seat, its socket address is kept here: a continuation the harness refused
// (wake_failed) leaves the seat with no MCP session of ours, and the seat would wait out its
// holder's term — it ends by that address's token instead, by the seat itself (endreport.ts). A
// continuation that keeps the seat binds it in its own session: the address is dropped then — an
// old token never ends the seat later. Process-wide, by seat id: a restarted daemon has none.
import { type Reported, reportEnd } from "./endreport.ts";
import { dropOwnHoldRecord } from "./holdrecord.ts";
import { onSeatBound } from "./seatsession.ts";

const handed = new Map<string, { key: string; url: string }>();
onSeatBound((seat) => handed.delete(seat));

/** The outcome of a seat's end by its own token, as the row's own_revoke names it. */
export function endOutcome(r: Reported | null, standing: string): string {
  if (!r) return "gone";
  if (r.how === "stopped" && (r.ended.includes(standing) || !r.waiting.includes(standing)))
    return "revoked";
  return r.how === "moved" ? "gone" : `park_end_${r.how}`;
}

export const handSeat = (standing: string, key: string, url: string): void => {
  handed.set(standing, { key, url });
};

/** The handed seat's own end, once; null — none handed (or already ended). */
export async function endHanded(standing: string): Promise<string | null> {
  const h = handed.get(standing);
  if (!h) return null;
  handed.delete(standing);
  const r = await reportEnd(h.url, "session_deleted");
  dropOwnHoldRecord(h.key, h.url);
  return endOutcome(r, standing);
}
