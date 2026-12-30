// End the forgotten session by its uniquely matched hold (#14726), never a whole channel.
import { channelTokenOf } from "../shared/api/channel.ts";
import { channelSessionOf } from "./channelnamed.ts";
import { reportEnd } from "./endreport.ts";
import { localSocketPathOf } from "./hold.ts";
import {
  dropOwnHoldRecord,
  HOLD_RECORD_MAX_AGE_MS,
  type HoldRecord,
  holdRecordsWhere,
  keyOf,
} from "./holdrecord.ts";
import type { Run } from "./orchestra-runs.ts";
import { otherRealm } from "./realms.ts";
import { localSocketAlive } from "./sweep.ts";

/** A pass reads spawned holds at most once, and only when needed. */
export function holdSnapshot(): () => HoldRecord[] {
  let records: HoldRecord[] | undefined;
  return () => (records ??= holdRecordsWhere((h) => !!h.spawned_for));
}

/** The seat stands in the run's graph. The record writes @owner/slug, the row rN, and the daemon's
 * own passes run in no session, where neither spelling was learnt: the seat's public address in
 * the record decides; without one only a graph surely another refuses (#15492). */
const ofGraph = (h: HoldRecord, realm: string): boolean =>
  h.binding ? h.binding.realm === realm : !otherRealm(h.realm, realm);

export function holdOf(r: Run, records: () => HoldRecord[] = holdSnapshot()) {
  const found = records().filter(
    (h) =>
      typeof h.realm === "string" &&
      h.spawned_for?.realm === r.realm &&
      ofGraph(h, r.realm) &&
      String(h.spawned_for.room) === r.room &&
      h.spawned_for?.invite === (r.pair ?? r.invite),
  );
  return found.length === 1 ? found[0] : null;
}

export async function endHold(r: Run, records?: () => HoldRecord[]): Promise<string> {
  try {
    return await endReadableHold(r, records);
  } catch {
    return "hold_unreadable";
  }
}

async function endReadableHold(r: Run, records?: () => HoldRecord[]): Promise<string> {
  const rec = holdOf(r, records);
  if (!rec) return "no_seat_session";
  const key = rec.key ?? keyOf(rec.realm, rec.karta, rec.name);
  if (await localSocketAlive(localSocketPathOf(key))) return "due";
  const token = channelTokenOf(rec.url);
  const session = (token && channelSessionOf(token)) || rec.channel_session || rec.session;
  if (!session) return "no_channel_session";
  const result = await reportEnd(rec.url, "session_deleted", { vestOnly: true, session });
  if (r.standing_id && result.ended.includes(r.standing_id)) {
    dropOwnHoldRecord(key, rec.url);
    return "revoked";
  }
  if (r.standing_id && result.waiting.includes(r.standing_id)) return "held_still_waiting";
  if (
    result.how === "unknown" &&
    typeof rec.at === "number" &&
    Date.now() - rec.at < HOLD_RECORD_MAX_AGE_MS
  )
    return "due";
  return result.how === "moved" ? "gone" : `hold_end_${result.how}`;
}

// A returning bridge needs time to reclaim its socket after daemon handover (#14726).
const RETURN_GRACE_MS = 5 * 60_000;

/** Revisit the old outcome only after the holder's return window. */
export function retryOldHold(r: Run, hand: boolean, records: () => HoldRecord[]): void {
  if (
    (r.state === "ended" || r.state === "no_seat") &&
    r.own_revoke === "no_seat_session" &&
    r.standing_id &&
    !hand
  ) {
    try {
      const rec = holdOf(r, records);
      if (rec && (rec.at == null || Date.now() - rec.at > RETURN_GRACE_MS)) r.own_revoke = "due";
    } catch {
      // An unreadable snapshot must not prevent the rest of the pass (#14726).
    }
  }
}
