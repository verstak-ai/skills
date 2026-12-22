// The child's own seat a loss marker record names (graph @nks/nks-dev, #7505, #6625): after a
// plugin reload the launcher's revoke of a returned child, before its bridge's "held", goes by
// this seat — its graph, role and name as it held them. Never the launcher's role: a child may
// stand on another role than its parent, and a revoke by the parent's role misses the child's
// seat. An older record without it — the child's hold record by its key; not known — null, and
// nothing is revoked by a guess.
import { readFileSync } from "node:fs";

import { holdFilePathOf } from "../shared/standings.ts";
import { authDir } from "./bridge-io.ts";
import type { Returned } from "./leaddoors.ts";
import type { Place } from "./satellite.ts";

export function returnedSeat(was: Returned): Place | null {
  if (was.seat?.name && was.seat.realm && was.seat.karta) return was.seat;
  if (!was.key || !was.name) return null;
  try {
    const rec = JSON.parse(readFileSync(holdFilePathOf(authDir(), was.key), "utf8"));
    if (rec?.name !== was.name || !rec.realm || rec.karta == null) return null;
    return { realm: String(rec.realm), karta: String(rec.karta), name: was.name };
  } catch {
    return null;
  }
}
