// A live satellite keeps an idle bb runtime from being unloaded (#14628).
import { isSatelliteOf, SUB_RE } from "../shared/satname.ts";
import { holdOf } from "./orchestra-hold-end.ts";
import type { SeatHolder } from "./orchestra-reap-held.ts";
import type { Run } from "./orchestra-runs.ts";

export function bbHasSatellite(r: Run, holders?: () => SeatHolder[]): boolean {
  if (!holders || !r.bb?.thread) return false;
  const all = holders();
  const root = all.flatMap((h) =>
    h.seats.filter((_, i) => !!r.standing_id && h.ids?.[i] === r.standing_id),
  );
  if (!root.length) {
    const hold = holdOf(r);
    if (hold?.name) root.push(hold.name);
  }
  return all.some((h) =>
    h.seats.some(
      (name) =>
        SUB_RE.test(name) &&
        (h.thread === r.bb?.thread ||
          (!h.thread && root.some((base) => isSatelliteOf(base, name)))),
    ),
  );
}
