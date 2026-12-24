// What wakes a sleeping run on this tact, and how the continuation is told of it (graph
// @nks/nks-dev, nodes #10995, #13573, #14753): an entry of the case, words to its parked seat, or
// background work its runtime's end cut short.
import type { NarrowBriefMode } from "../delivery/index.ts";
import { ORCHESTRA } from "../delivery/index.ts";
import { words } from "../shared/lang.ts";
import { seatWordsOf } from "./dshparkend.ts";
import type { Run } from "./orchestra-run-types.ts";

export interface Wake {
  /** The waking entry's number; null — none. */
  entry: number | null;
  /** Words the parked seat took. */
  seat: number;
}

/** `entry` — the page's waking entry; null — nothing wakes the run. */
export function wakeOf(r: Run, entry: number | null): Wake | null {
  const seat = seatWordsOf(r);
  return entry !== null || seat > 0 || r.bb?.cut ? { entry, seat } : null;
}

/** The wake as the tact's row names it. */
export const wakeName = (k: Wake): string =>
  k.entry !== null ? String(k.entry) : k.seat > 0 ? `seat_${k.seat}` : "background_cut";

export function wakeBrief(k: Wake, room: string, narrow?: NarrowBriefMode): string {
  const w = words(ORCHESTRA);
  if (k.entry !== null) return w.dshContinue(room, k.entry, narrow);
  return k.seat > 0 ? w.dshContinueSeat(room, k.seat, narrow) : w.bbContinueCut(room, narrow);
}
