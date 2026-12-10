// A headless process that outlives its failed turn (graph @nks/nks-dev, nodes #12904, #12907):
// Antigravity without a login prints result ERROR and does not exit, holding the launcher's slot.
// The observer ends such a process past a grace — by the run's own tree stop, the process proven
// ours — and the row names it `<harness>_result_error_hung`.
import { envName } from "../delivery/index.ts";
import { dshTerminate } from "./orchestra-dsh-proc.ts";
import { HEADLESS, isHeadless } from "./orchestra-headless.ts";
import type { SeatHolder } from "./orchestra-reap-held.ts";
import type { Run } from "./orchestra-runs.ts";

const HANG_MS = Number(process.env[envName("HEADLESS_HANG_MS")]) || 15_000;

/** True — the row moved: the failed end first seen, or the hung process sent its stop. */
export async function endHung(
  r: Run,
  holders?: () => SeatHolder[],
  now = Date.now(),
): Promise<boolean> {
  const d = r.dsh;
  if (!d || !isHeadless(r.harness) || !HEADLESS[r.harness].hangsAfterError) return false;
  if (!d.final || d.final === "completed" || d.exit || d.hung) return false;
  if (!d.final_at) {
    d.final_at = new Date(now).toISOString();
    return true;
  }
  if (now - Date.parse(d.final_at) < HANG_MS) return false;
  await dshTerminate(r, "result_error_hung", holders);
  // Marked only once the stop was sent: a pass whose reading failed sent nothing, and the next
  // pass tries again (its reason, if any, stands in `spared`).
  if (d.signalled) d.hung = true;
  return true;
}
