import { ORCHESTRA } from "../delivery/index.ts";
import { type SeatEnd, seatEnd } from "../shared/api/places.ts";
import { words } from "../shared/lang.ts";
import type { Run } from "./orchestra-runs.ts";

/** The cause the api gave an ended seat (`ended_cause`, e.g. order_expired); null — not ended,
 * no cause, or not read. */
export const seatEndCause = async (base: string, token: string, r: Run): Promise<string | null> =>
  (await seatOver(base, token, r.standing_id))?.cause ?? null;

/** A failed or ambiguous read is never evidence that a seat ended. */
export const seatEnded = async (base: string, token: string, r: Run): Promise<boolean> =>
  !!(await seatOver(base, token, r.standing_id));

/** The end of the seat, only when it is read and says so: a refusal (403 without the writer's
 * role, 404) says nothing of it. */
export async function seatOver(
  base: string,
  token: string,
  key: string | undefined,
): Promise<SeatEnd | null> {
  try {
    if (!key) return null;
    const res = await seatEnd(base, key, {
      headers: { authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(10_000),
    });
    return res.ok ? await res.json() : null;
  } catch {
    return null;
  }
}

export async function markEndedSeats(
  base: string,
  token: string,
  runs: Record<string, Run>,
  gone?: { gone: boolean },
): Promise<string[]> {
  const said: string[] = [];
  for (const r of Object.values(runs)) {
    if (gone?.gone) break;
    // A seat with a signal not read whole is asked whatever its composition: over, it waits no more.
    const asked = r.seat_unread ? true : r.rooms === 0 && !!r.sat && !r.idle_due;
    if (r.state !== "raised" || r.exec?.exit || r.tree?.exit) continue;
    if (!asked || !r.standing_id || r.seat_ended) continue;
    if ((await seatEnded(base, token, r)) && !gone?.gone) {
      r.seat_ended = true;
      delete r.seat_unread;
      const w = words(ORCHESTRA);
      said.push(w.leadRow(r.realm, r.room, r.invite, w.seatEnded()));
    }
  }
  return said;
}
