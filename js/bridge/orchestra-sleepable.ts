// Returning a session after a process exit (graph @nks/nks-dev, nodes #12747, #12834).
import type { Run } from "./orchestra-run-types.ts";

export const dshSleepable = (r: Run): boolean =>
  r.dsh?.final === "completed" && r.dsh.exit === "0" && !!r.dsh.session;

export const opencodeSleepable = (r: Run): boolean =>
  !r.dsh &&
  r.harness === "opencode" &&
  !!(r.exec?.session || r.process_end?.session) &&
  !!r.process_end &&
  r.process_end.kind !== "quenched" &&
  !r.foreign_stop &&
  r.stop_outcome !== "stopped";

export const sessionSleepable = (r: Run): boolean => dshSleepable(r) || opencodeSleepable(r);
