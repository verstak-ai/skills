// Returning a session after a process exit (graph @nks/nks-dev, nodes #12747, #12834).
import type { Run } from "./orchestra-run-types.ts";

// A daemon handover loses the exit code of the predecessor's child: the successor sees the
// process gone and names its exit "unknown". dsh's own `final` completed is the clean end — the
// exit code adds nothing to it, and an unknown exit is no failure (#12863).
export const dshSleepable = (r: Run): boolean =>
  r.dsh?.final === "completed" &&
  (r.dsh.exit === "0" || r.dsh.exit === "unknown") &&
  !!r.dsh.session;

export const bbSleepable = (r: Run): boolean =>
  !!r.bb?.thread &&
  !r.bb.archived &&
  ((r.bb.final === "completed" && r.bb.exit === "0") ||
    // A restart of bb cut the turn (graph @nks/nks-dev, node #14888): the row sleeps as after a
    // clean end — the same seat, the same thread, woken by the next word.
    (r.bb.final === "interrupted" && r.bb.exit === "interrupted"));

export const opencodeSleepable = (r: Run): boolean =>
  !r.dsh &&
  !r.bb &&
  r.harness === "opencode" &&
  !!(r.exec?.session || r.process_end?.session) &&
  !!r.process_end &&
  r.process_end.kind !== "quenched" &&
  !r.foreign_stop &&
  r.stop_outcome !== "stopped";

export const sessionSleepable = (r: Run): boolean =>
  dshSleepable(r) || bbSleepable(r) || opencodeSleepable(r);
