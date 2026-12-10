// The one revoke of a bridge-own run's seat by the seat's own session (graph @nks/nks-dev, nodes
// #12941, #12741; case №6456 [25]): DELETE with the X-NKS-Session-Id of the MCP session the seat
// is bound in (seatsession.ts) — by the seat itself, ended_by self, the api writes the ownerless
// call at once; without that session nothing goes (it would be a person's). Its outcome stays on
// the row (`own_revoke`) and it is never repeated. A row already ended whose seat is still ours —
// a sleep's end, «session not returnable», or a registration laid on a row its exit had just
// ended — waits for it as `due`; the observer's pass sends it (exec-exit.ts).
import { revokeStanding } from "../shared/api/places.ts";
import { runProcess } from "./orchestra-own-proof.ts";
import type { Run } from "./orchestra-runs.ts";
import { ORCHESTRA_SESSION_HEADER } from "./orchestra-session.ts";
import { forgetSeat, seatSessionOf } from "./seatsession.ts";

/** An ended row's own revoke not yet sent. */
export const DUE = "due";

async function revokeOwn(base: string, token: string, r: Run, seat: string): Promise<string> {
  const session = seatSessionOf(seat);
  if (!session) return "no_seat_session";
  try {
    const res = await revokeStanding(base, seat, {
      redirect: "error",
      headers: {
        authorization: `Bearer ${token}`,
        "x-nks-realm": r.realm,
        [ORCHESTRA_SESSION_HEADER]: session,
      },
      signal: AbortSignal.timeout(10_000),
    });
    if (res.ok) return "revoked";
    if (res.status === 410) return "gone";
    return `refused_${res.status}`;
  } catch (e) {
    return `failed ${(e as Error).message.slice(0, 60)}`;
  }
}

/** The revoke of the row's seat, its outcome on the row. */
export async function revokeSeat(base: string, token: string, r: Run, seat: string): Promise<void> {
  const got = await revokeOwn(base, token, r, seat);
  r.own_revoke = got;
  if (got === "revoked" || got === "gone") {
    r.seat_ended = true;
    r.sent = [...(r.sent ?? []), { seat, reason: "own_revoke" }];
    forgetSeat(seat);
  } else
    process.stderr.write(
      `own_revoke_not_done ${r.room} ${r.invite} ${seat} ${got} — the seat waits its holder's term\n`,
    );
}

/** Ends that are no own end of the seat: a person's stop of it (its trace stands, U6). */
const handEnd = (r: Run): boolean =>
  !!r.foreign_stop || r.why === "seat_revoked" || /_elsewhere$/.test(r.why ?? "");

/** An ended row of our own process whose seat is still ours: its revoke is due. */
export function markDue(r: Run): void {
  if (r.state !== "ended" || !r.dsh || !r.standing_id || r.own_revoke || handEnd(r)) return;
  r.own_revoke = DUE;
}

/** Send the due revoke once the run's process is gone by its pair (R1); not read — later (R2).
 * True — the row moved. */
export async function revokeDue(base: string, token: string, r: Run): Promise<boolean> {
  if (r.own_revoke !== DUE || !r.standing_id) return false;
  if (handEnd(r)) {
    r.own_revoke = "person_order";
    return true;
  }
  const now = await runProcess(r);
  if (!("gone" in now)) return false;
  await revokeSeat(base, token, r, r.standing_id);
  return true;
}
