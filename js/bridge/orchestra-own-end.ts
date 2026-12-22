// The seat of a bridge-own run whose process is gone — crashed, killed, or a clean exit that does
// not sleep (no open share, the case closed) — goes by the seat's own hand (graph @nks/nks-dev,
// nodes #12941, #12741; LAB 10.12 on 8.26.0 and on 412b0b68; case №6456 [20], [23], [25], [28],
// [50]). Never our stop order: nobody alive could confirm it, it expired,
// and the api ended the seat as a person's — the stop trace, no ownerless call. Never the end
// event process_died either: the api only marks the holder gone and its sweeper ends the seat an
// hour later. The session is not returnable, so the daemon revokes the seat itself, once, with the
// seat's own session (X-NKS-Session-Id — the MCP session its registration bound, seatsession.ts):
// by the seat itself, ended_by self, and the api writes the ownerless call at once. Without that
// session it sends nothing — a revoke without it is a person's. The process is read again by its
// pair first (R1); a reading that failed sends nothing (R2). A person's stop order on the seat
// keeps its trace: nothing goes. A refused revoke is said, not repeated; the hour's wait for the
// holder stays the fallback.
import { dshFailure } from "./orchestra-dsh-proc.ts";
import { SHARE_CLAIMED } from "./orchestra-dsh-reinvite.ts";
import { ownTag } from "./orchestra-headless.ts";
import { runProcess } from "./orchestra-own-proof.ts";
import { revokeSeat } from "./orchestra-own-revoke.ts";
import type { Run } from "./orchestra-runs.ts";

/** What the pass did: the row ended; kept — not read, nothing sent, the next pass reads again;
 * none — not this path's (an order of ours still open, the process alive). */
export type OwnEnd = "ended" | "kept" | "none";

/** Closed outcomes of our own order that say nobody carried it out. */
const UNSERVED = new Set(["expired", "failed", "refused"]);

/**
 * Our own process has exited and its seat stands: from here no stop order of ours ever goes to
 * that seat (LAB 10.12 on 412b0b68: a pi run exited 0 with no open share, our client_exited stop
 * expired, the api ended the seat as a person's). A clean exit comes here only after the sleep
 * was judged and not armed (exec-exit.ts); an order of ours still open keeps its own path; a
 * person's order on the seat is answered by nothing at all.
 */
export const ownEndDue = (r: Run): boolean =>
  !!(r.dsh?.exit || r.bb?.exit) &&
  !!r.standing_id &&
  (!r.order_id || !!r.foreign_stop || UNSERVED.has(r.stop_outcome ?? ""));

/** End the row of a gone process; its seat by its own hand. */
export async function endOwnSeat(base: string, token: string, r: Run): Promise<OwnEnd> {
  if (!ownEndDue(r)) return "none";
  if (r.bb) {
    if (!r.bb.stopped && !r.bb.exit) return "none";
  } else {
    const now = await runProcess(r);
    if ("unknown" in now) {
      r.why = `own_end_unread ${now.unknown}`;
      return "kept";
    }
    if (!("gone" in now)) return "none";
  }
  // A person's order on the seat: its trace stands — no revoke, no order of ours (U6).
  if (r.foreign_stop) {
    r.own_revoke = "person_order";
    r.state = "ended";
    return "ended";
  }
  await revokeSeat(base, token, r, r.standing_id ?? "");
  r.state = "ended";
  // The sleep's own verdict at this exit names the end (the seat left, the share went on).
  if (!SLEEP_ENDS.has(r.why ?? ""))
    r.why = r.bb
      ? `bb_ended_${r.bb.final ?? "no_final"}`
      : (dshFailure(r) ?? `${ownTag(r)}_ended_${r.dsh?.final ?? "no_final"}`);
  return "ended";
}

/** The ends the sleep's judgment names at an exit (orchestra-dsh-dormant.ts goDormant). */
const SLEEP_ENDS = new Set(["dormant_seat_left", SHARE_CLAIMED]);
