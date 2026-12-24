// What wakes a sleeping run on this tact, and how the continuation is told of it (graph
// @nks/nks-dev, nodes #10995, #13573, #14753): an entry of the case, words to its parked seat, or
// background work its runtime's end cut short.
import type { NarrowBriefMode } from "../delivery/index.ts";
import { ORCHESTRA } from "../delivery/index.ts";
import { words } from "../shared/lang.ts";
import { seatWordsOf } from "./dshparkend.ts";
import type { ChildWake } from "./orchestra-child-cases.ts";
import type { Run } from "./orchestra-run-types.ts";

export interface Wake {
  /** The waking entry's number; null — none. */
  entry: number | null;
  /** Words the parked seat took. */
  seat: number;
  /** A word in a case the run opened under the call's (#14776). */
  child?: ChildWake;
}

/** `entry` — the page's waking entry; null — nothing wakes the run. */
export function wakeOf(r: Run, entry: number | null, child?: ChildWake | null): Wake | null {
  const seat = seatWordsOf(r);
  return entry !== null || seat > 0 || r.bb?.cut || child
    ? { entry, seat, ...(child ? { child } : {}) }
    : null;
}

/** The wake as the tact's row names it. */
export const wakeName = (k: Wake): string =>
  k.entry !== null
    ? String(k.entry)
    : k.seat > 0
      ? `seat_${k.seat}`
      : k.child
        ? `child_${k.child.entry}`
        : "background_cut";

export function wakeBrief(k: Wake, room: string, narrow?: NarrowBriefMode): string {
  const w = words(ORCHESTRA);
  if (k.entry !== null) return w.dshContinue(room, k.entry, narrow);
  if (k.child && !k.seat) return w.childContinue(room, k.child.room, k.child.entry, narrow);
  return k.seat > 0 ? w.dshContinueSeat(room, k.seat, narrow) : w.bbContinueCut(room, narrow);
}
