// A live park can carry an empty-composition stop before idle_due (#14725).
import { parkOf } from "./dshpark.ts";
import { caseLed } from "./orchestra-dsh-cases.ts";
import type { Run } from "./orchestra-runs.ts";

export function asleepDue(r: Run): boolean {
  if (r.state !== "dormant" || !caseLed(r) || r.rooms !== 0) return false;
  const park = parkOf(r.standing_id);
  if ((park?.words ?? 0) > 0 || (r.dormant?.seat_words ?? 0) > 0) return false;
  return (
    !!r.idle_due ||
    (!!park &&
      !park.gone &&
      r.n !== undefined &&
      (r.park_empty_refused_n === undefined || r.n > r.park_empty_refused_n))
  );
}
