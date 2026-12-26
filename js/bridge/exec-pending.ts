// Whether an owned client lifecycle keeps the observer and the daemon alive (#9256, #10777).
import { holdOf, holdSnapshot } from "./orchestra-hold-end.ts";
import { handEnd } from "./orchestra-own-revoke.ts";
import { LIVE, readRuns } from "./orchestra-runs.ts";

export function execPending(authDir: string): boolean {
  try {
    const records = holdSnapshot();
    return Object.values(readRuns(authDir)).some(
      (r) =>
        (!!(r.exec || r.tree) && LIVE.includes(r.state)) ||
        ((r.state === "ended" ||
          r.state === "no_seat" ||
          (r.state === "refused" && !!(r.dsh?.exit || r.bb?.exit))) &&
          r.tree?.state === "ready") ||
        ((r.state === "ended" || r.state === "no_seat" || r.state === "refused") &&
          !!r.bb?.thread &&
          !r.bb.archived) ||
        // A headless stop sent and not yet seen through (#12904): the observer confirms it.
        (!!r.dsh?.signalled && !r.dsh.terminated) ||
        ((r.state === "ended" || r.state === "no_seat") &&
          r.own_revoke === "no_seat_session" &&
          !!r.standing_id &&
          !handEnd(r) &&
          !!holdOf(r, records)) ||
        // An ended row's own revoke not yet sent (#12941): the observer sends it.
        r.own_revoke === "due",
    );
  } catch {
    return true;
  } // preserve a corrupt registry for recovery, never reinterpret it as empty
}
