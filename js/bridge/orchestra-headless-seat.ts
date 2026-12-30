// The seat a headless run's own process registered (graph @nks/nks-dev, node #12904): the tape's
// pair spawned_for names a seat, but another seat may register with the same pair — so a claimed
// seat becomes the run's only when a live session of this daemon whose bridge lies in the run's
// own proven process tree holds it. Then it is the row's `standing_id`, with the composition the
// tape gave it; a claim never so held gets no stop order and is no seat of the run. The process,
// its tree and the holders in it are read as pairs (orchestra-proc-state.ts,
// orchestra-tree-holders.ts): the tree is taken only when its root is the run's very process, a
// holder is in it only by its bridge's pair and where the holders read before and after the tree
// agree, and a reading that is unknown binds nothing — the reason stands, the next pass reads.
import { SUB_RE } from "../shared/satname.ts";
import { isHeadless } from "./orchestra-headless.ts";
import { runProcess } from "./orchestra-own-proof.ts";
import { PROC_IO, type ProcIo } from "./orchestra-proc-state.ts";
import type { SeatHolder } from "./orchestra-reap-held.ts";
import type { Run } from "./orchestra-runs.ts";
import { treeHolders } from "./orchestra-tree-holders.ts";

/** The states a headless row's seat is bound in. */
export const OPEN = new Set<Run["state"]>(["launched", "no_seat", "refused", "raised", "stopping"]);

/** True while a row may accept a seat binding, including a bb launch awaiting `bb thread spawn` (#13431). */
export const canBindSeat = (r: Run): boolean =>
  OPEN.has(r.state) || (!!r.bb && r.state === "preparing");

/** True while an open row still awaits seat confirmation for its current launch/wake (#13139). */
export const awaitingSeat = (r: Run): boolean =>
  OPEN.has(r.state) && r.state !== "raised" && r.state !== "stopping";

/** Bind each headless run's claimed seat held by a bridge of its own tree, and raise a woken
 * bridge-own continuation once its tree holds its bound (or rotated) seat (#13139). True — a row moved. */
export async function bindOwnSeats(
  runs: Record<string, Run>,
  holders?: () => SeatHolder[],
  io: ProcIo = PROC_IO,
): Promise<boolean> {
  let moved = false;
  for (const r of Object.values(runs)) {
    if (r.bb?.thread && !r.bb.exit && r.state === "launched" && r.standing_id && holders) {
      try {
        const seat = r.standing_id;
        if (
          holders().some(
            (h) =>
              h.thread === r.bb?.thread &&
              h.ids?.some((id, i) => id === seat && !SUB_RE.test(h.seats[i] ?? "")),
          )
        ) {
          bindSeat(r, seat);
          moved = true;
        }
      } catch {
        // An unread holder list is not proof of a returned seat.
      }
      continue;
    }
    const d = r.dsh;
    const unraised = awaitingSeat(r);
    const own = unraised ? r.standing_id : undefined;
    const claims = !r.standing_id || unraised ? r.seat_claims : undefined;
    if (
      (!claims && !own) ||
      !d ||
      (!isHeadless(r.harness) && !own) ||
      !OPEN.has(r.state) ||
      !holders
    )
      continue;
    const unknown = (why: string): void => {
      d.bind_unknown = why;
      moved = true;
    };
    const now = await runProcess(r, io);
    if ("unknown" in now) {
      unknown(`process_unknown ${now.unknown}`);
      continue;
    }
    if (!("alive" in now)) continue;
    if (!now.alive.born) {
      unknown("birth_unrecorded");
      continue;
    }
    const th = await treeHolders(now.alive, holders, io);
    if ("unknown" in th) unknown(th.unknown);
    if (!("tree" in th)) continue;
    const match = (id: string | null): id is string => !!id && (id === own || !!claims?.[id]);
    const held = th.held.find((h) => h.ids?.some(match));
    const seat = held?.ids?.find(match);
    if (!held || !seat) continue;
    bindSeat(r, seat);
    moved = true;
  }
  return moved;
}

/** The seat becomes the run's: its claim's composition, if the tape gave one, moves onto the
 * row; every other claim goes (orchestra-register-bind.ts binds the same way at registration).
 * Only a row still open takes a seat — an ended row stays ended, never raised again by a late
 * binding. False — not bound. */
export function bindSeat(r: Run, seat: string): boolean {
  if (!canBindSeat(r)) return false;
  const claim = r.seat_claims?.[seat];
  if (r.standing_id !== seat) delete r.holder_gen; // the former seat's says nothing of this one
  r.standing_id = seat;
  if (claim) {
    const { n, rooms, sat, idle_due } = claim;
    r.holder_gen = claim.holder_gen;
    Object.assign(r, { n, rooms, ...(sat ? { sat } : {}) });
    if (idle_due) r.idle_due = true;
    else delete r.idle_due;
  }
  delete r.seat_claims;
  if (r.dsh) delete r.dsh.bind_unknown;
  if (r.state !== "raised" && r.state !== "stopping" && r.state !== "preparing") r.state = "raised";
  return true;
}
