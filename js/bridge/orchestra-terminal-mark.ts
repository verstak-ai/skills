// A stale mark counts only when the launch and the current Orca are both local (#11685).
import type { Run } from "./orchestra-runs.ts";

const PAIRED = ["ORCA_ENVIRONMENT", "ORCA_PAIRING_CODE"];
export const orcaLocal = (env: NodeJS.ProcessEnv = process.env): boolean =>
  !PAIRED.some((k) => env[k]);
export const markHolds = (r: Run, env: NodeJS.ProcessEnv = process.env): boolean =>
  !!r.terminal_absent && r.orca_local === true && orcaLocal(env);
