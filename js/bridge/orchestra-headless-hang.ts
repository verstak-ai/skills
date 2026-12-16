// A headless process that outlives its failed turn (graph @nks/nks-dev, nodes #12904, #12907,
// #13218): Antigravity without a login prints result ERROR and does not exit, and with an active
// background timer/task on HTTP 429 quota exhaustion logs the error only to `--log-file` (`d.mark`)
// while `.events.ndjson` freezes without a `result` event. The observer ends such a process past a
// grace — sparing a live parent whose `.events.ndjson` keeps growing without a newer log failure —
// and the row names it `<harness>_result_error_hung`.
import { statSync } from "node:fs";

import { envName } from "../delivery/index.ts";
import { dshTerminate } from "./orchestra-dsh-proc.ts";
import { HEADLESS, isHeadless } from "./orchestra-headless.ts";
import type { SeatHolder } from "./orchestra-reap-held.ts";
import type { Run } from "./orchestra-runs.ts";

const HANG_MS = Number(process.env[envName("HEADLESS_HANG_MS")]) || 15_000;
const LOG_HANG_MS =
  Number(process.env[envName("HEADLESS_LOG_HANG_MS")]) ||
  Number(process.env[envName("HEADLESS_HANG_MS")]) ||
  60_000;

const sizeOf = (p: string): number => {
  try {
    return statSync(p).size;
  } catch {
    return 0;
  }
};

/** True — the row moved: the failed end first seen, cleared by fresh events, or its stop sent. */
export async function endHung(
  r: Run,
  holders?: () => SeatHolder[],
  now = Date.now(),
): Promise<boolean> {
  const d = r.dsh;
  if (!d || !isHeadless(r.harness)) return false;
  const kind = HEADLESS[r.harness];
  if (!kind.hangsAfterError || d.final === "completed" || d.exit || d.hung) return false;
  if (!d.final) {
    const found = d.mark ? kind.logFailure?.(d.mark) : null;
    if (!found) {
      if (!d.log_fail) return false;
      delete d.log_fail;
      return true;
    }
    const eventsBytes = sizeOf(d.events);
    if (!d.log_fail) {
      d.log_fail = {
        at: new Date(now).toISOString(),
        events_bytes: eventsBytes,
        mark_end: found.markEnd,
      };
      return true;
    }
    if (eventsBytes > d.log_fail.events_bytes) {
      if (found.markEnd > d.log_fail.mark_end) {
        d.log_fail = {
          at: new Date(now).toISOString(),
          events_bytes: eventsBytes,
          mark_end: found.markEnd,
        };
      } else {
        d.log_fail = {
          at: "",
          events_bytes: eventsBytes,
          mark_end: found.markEnd,
          cleared: true,
        };
      }
      return true;
    }
    if (d.log_fail.cleared) {
      if (found.markEnd <= d.log_fail.mark_end) return false;
      d.log_fail = {
        at: new Date(now).toISOString(),
        events_bytes: eventsBytes,
        mark_end: found.markEnd,
      };
      return true;
    }
    if (found.markEnd > d.log_fail.mark_end) d.log_fail.mark_end = found.markEnd;
    if (now - Date.parse(d.log_fail.at) < LOG_HANG_MS) return false;
    d.final = found.final;
    d.final_at ??= d.log_fail.at;
  }
  if (!d.final_at) {
    d.final_at = new Date(now).toISOString();
    return true;
  }
  if (now - Date.parse(d.final_at) < HANG_MS) return false;
  await dshTerminate(r, "result_error_hung", holders);
  // Marked only once the stop was sent: a pass whose reading failed sent nothing, and the next
  // pass tries again (its reason, if any, stands in `spared`).
  if (d.signalled) {
    d.hung = true;
    delete d.log_fail;
  }
  return true;
}
