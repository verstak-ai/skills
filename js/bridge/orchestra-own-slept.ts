// The slept life a continuation leaves and may return to (graph @nks/nks-dev, node #10995), for
// every process the bridge raises itself — dsh's and a headless harness's (#12904). The snapshot
// takes EVERY field the continuation clears, so a rollback returns the slept life whole — exit
// proofs and stop outcomes included (#10995 review 4).
import type { Run } from "./orchestra-runs.ts";

export interface Slept {
  dormant: Run["dormant"];
  dsh: NonNullable<Run["dsh"]>;
  at: string;
  stop_outcome: Run["stop_outcome"];
  order_id: Run["order_id"];
  stopping_at: Run["stopping_at"];
  restop: Run["restop"];
  sat: Run["sat"];
  rooms: Run["rooms"];
  n: Run["n"];
  idle_due: Run["idle_due"];
  seat_unread: Run["seat_unread"];
  treeExit: string | undefined;
  closed: Run["closed"];
  process_end: Run["process_end"];
}

/** The slept life of a run whose process record carries a session; none — a first launch. */
export function sleptOf(run: Run): Slept | undefined {
  const d = run.dsh;
  if (d?.session === undefined) return undefined;
  return {
    dormant: run.dormant,
    dsh: { ...d },
    at: run.at,
    stop_outcome: run.stop_outcome,
    order_id: run.order_id,
    stopping_at: run.stopping_at,
    restop: run.restop,
    sat: run.sat,
    rooms: run.rooms,
    n: run.n,
    idle_due: run.idle_due,
    seat_unread: run.seat_unread,
    treeExit: run.tree?.exit,
    closed: run.closed,
    process_end: run.process_end,
  };
}

/** The continuation failed: the sleep stands, named by why it did not wake. */
export function restoreSlept(run: Run, slept: Slept, why: string): void {
  run.state = "dormant";
  run.why = `dormant_wake_${why}`;
  run.dormant = slept.dormant;
  run.dsh = slept.dsh;
  run.at = slept.at;
  run.stop_outcome = slept.stop_outcome;
  run.order_id = slept.order_id;
  run.stopping_at = slept.stopping_at;
  run.restop = slept.restop;
  run.sat = slept.sat;
  run.rooms = slept.rooms;
  run.n = slept.n;
  run.idle_due = slept.idle_due;
  run.seat_unread = slept.seat_unread;
  run.closed = slept.closed ?? run.closed;
  run.process_end = slept.process_end ?? run.process_end;
  if (run.tree) run.tree.exit = slept.treeExit ?? run.tree.exit;
}

/**
 * The continuation's own client life (#10995): the slept life's exit marks must not end the new
 * process at once. It is a new launch for every raise window too: at moves to now, and the first
 * life's composition marks (sat/rooms/n, idle_due) reset, so expireLaunches and the no-join stop
 * judge the continuation by its own age.
 */
export function freshLife(run: Run): void {
  if (run.tree) run.tree.exit = undefined;
  delete run.closed;
  delete run.process_end;
  run.at = new Date().toISOString();
  delete run.stop_outcome;
  delete run.order_id;
  delete run.stopping_at;
  delete run.restop;
  delete run.why;
  delete run.sat;
  delete run.rooms;
  delete run.n;
  delete run.idle_due;
  delete run.seat_unread;
}
