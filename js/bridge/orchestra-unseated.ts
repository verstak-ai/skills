// End a first launch whose call is no longer needed, without waiting for its window (#14717).
import { ORCHESTRA } from "../delivery/index.ts";
import { words } from "../shared/lang.ts";
import { terminateBbNoSeat } from "./orchestra-bb-proc.ts";
import { readCaseHistory, readCaseStatus } from "./orchestra-case-read.ts";
import { dshTerminate } from "./orchestra-dsh-proc.ts";
import { ownTag } from "./orchestra-headless.ts";
import { readRuns, type Run, runIdentity } from "./orchestra-runs.ts";

const unseated = (r: Run): boolean =>
  r.state === "launched" &&
  !r.standing_id &&
  !Object.keys(r.seat_claims ?? {}).length &&
  !r.seat_unread && // the tape named its seat
  !r.dormant &&
  !!(r.dsh || r.bb) &&
  !r.dsh?.terminated &&
  !r.dsh?.signalled &&
  !r.dsh?.exit &&
  !r.bb?.exit;

export async function endUnseated(
  authDir: string,
  base: string,
  token: string,
  runs: Record<string, Run>,
  gone?: { gone: boolean },
): Promise<string[]> {
  const said: string[] = [];
  for (const [key, r] of Object.entries(runs)) {
    if (gone?.gone) break;
    if (!unseated(r)) continue;
    let reason: "case_closed" | "invite_withdrawn" | undefined;
    try {
      if ((await readCaseStatus(base, token, r)) !== "open") reason = "case_closed";
      else if (!gone?.gone) {
        const history = await readCaseHistory(base, token, r, Math.max(0, r.invite - 1));
        if (history.entries.some((e) => e.kind === "withdraw" && e.in_reply_to === r.invite))
          reason = "invite_withdrawn";
      }
      if (gone?.gone) break;
      const latest = readRuns(authDir)[key];
      if (!latest || !unseated(r)) continue;
      const sameLaunch =
        runIdentity({ ...latest, standing_id: undefined }) ===
        runIdentity({ ...r, standing_id: undefined });
      if (!sameLaunch) continue;
      if (latest.standing_id || latest.state !== r.state) {
        r.state = latest.state;
        if (latest.standing_id !== undefined) r.standing_id = latest.standing_id;
        if (latest.n !== undefined) r.n = latest.n;
        if (latest.rooms !== undefined) r.rooms = latest.rooms;
        if (latest.sat !== undefined) r.sat = latest.sat;
        continue;
      }
      if (!unseated(latest)) continue;
      if (!reason) continue;
    } catch {
      // An unread case or registry proves no end; the next tact tries again.
      continue;
    }
    if (r.dsh) {
      await dshTerminate(r, "no_seat");
      r.why = `${ownTag(r)}_no_seat_${reason}`;
    } else if (await terminateBbNoSeat(r)) r.why = `bb_no_seat_${reason}`;
    else continue;
    said.push(words(ORCHESTRA).leadRow(r.realm, r.room, r.invite, r.why));
  }
  return said;
}
