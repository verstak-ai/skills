import { ORCHESTRA } from "../delivery/index.ts";
import { type MyStanding, myStanding } from "../shared/api/places.ts";
import { words } from "../shared/lang.ts";
import { seatKey } from "../shared/public-address.ts";
import type { Run } from "./orchestra-runs.ts";

/** The cause the api gave an ended seat (`ended_cause`, e.g. order_expired); null — not ended,
 * no cause, or not read. */
export async function seatEndCause(base: string, token: string, r: Run): Promise<string | null> {
  const cause = await seatRow(base, token, r);
  return cause && typeof cause.ended_cause === "string" ? cause.ended_cause : null;
}

/** A failed or ambiguous read is never evidence that a seat ended. */
export const seatEnded = async (base: string, token: string, r: Run): Promise<boolean> =>
  !!(await seatRow(base, token, r));

/** The account's row of the run's seat, only when it is read whole and says ended. */
async function seatRow(base: string, token: string, r: Run): Promise<MyStanding | null> {
  try {
    if (!r.standing_id) return null;
    const res = await myStanding(base, r.standing_id, {
      headers: { authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) return null;
    const body: unknown = await res.json();
    const rows: unknown = Array.isArray(body) ? body : (body as { items?: unknown } | null)?.items;
    if (!Array.isArray(rows) || rows.length !== 1) return null;
    const row: unknown = rows[0];
    if (!row || typeof row !== "object" || Array.isArray(row)) return null;
    const item = row as MyStanding;
    return seatKey(item) === r.standing_id &&
      typeof item.ended_at === "string" &&
      Number.isFinite(Date.parse(item.ended_at))
      ? item
      : null;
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
