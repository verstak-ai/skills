// Which session end parks its seat (graph @nks/nks-dev, nodes #13573, #10995; dshpark.ts): the
// main seat of a session the orchestrator raised for a run of its own whose continuation returns
// to the same session (orchestra-dsh-cases.ts: dsh and the headless harnesses, #5042, #7493 v9, #12963) — the
// launch pair of the session names such a run of the registry that has not ended. Its end is no
// death: the run may sleep and a word to its seat must wake it, so the death window does not
// close it — the orchestrator ends it, lets it go to the continuation, or a hand ends it.
import { CFG } from "./config.ts";
import { endPark, parked, parkOf, parkSeat, touchPark, unpark } from "./dshpark.ts";
import { handSeat } from "./dshparkhand.ts";
import { standingIdIn } from "./hold.ts";
import { H } from "./holdstate.ts";
import { parkedHarness } from "./orchestra-dsh-cases.ts";
import { DUE, handEnd } from "./orchestra-own-revoke.ts";
import { readRuns, type Run } from "./orchestra-runs.ts";
import { sameRealm } from "./realms.ts";
import { launchPairOf } from "./spawned-for.ts";
import { state } from "./transport.ts";

/** The session's main seat belongs to a live own dsh run of the orchestrator. */
export function parkable(): boolean {
  const s = state.standing;
  if (CFG.satellite || !s?.name || !H.holder?.alive || !H.currentKey || !H.currentUrl) return false;
  if (!standingIdIn(s.realm)) return false;
  const pair = launchPairOf(s);
  if (!pair) return false;
  let runs: ReturnType<typeof readRuns>;
  try {
    runs = readRuns(CFG.authDir);
  } catch {
    return false;
  }
  return Object.values(runs).some(
    (r) =>
      parkedHarness(r.harness) &&
      !!r.dsh &&
      r.state !== "ended" &&
      r.state !== "refused" &&
      sameRealm(r.realm, s.realm) &&
      r.room.toLowerCase() === pair.room.toLowerCase() &&
      (r.pair ?? r.invite) === pair.invite,
  );
}

/**
 * A park whose run is over goes (exec-exit.ts, each observer pass): the run ended and its own
 * revoke is not still due, or no row of the registry names the seat. The seat never stays on the
 * server without a holder (PR #1096 review): it ends by its own token (endPark) — only a hand's
 * end (a person's stop, a revoke; orchestra-own-revoke.ts) keeps its trace and just lets go. A
 * row that sleeps, judges its exit or continues keeps its park, the hold record kept fresh.
 */
export async function settleParks(runs: Record<string, Run>): Promise<void> {
  for (const { standing: seat, pair } of parked()) {
    const rows = Object.values(runs).filter(
      (r) =>
        r.standing_id === seat ||
        (r.dormant?.seats ?? []).includes(seat) ||
        ((r.pair ?? r.invite) === pair.invite && r.room.toLowerCase() === pair.room.toLowerCase()),
    );
    const live = rows.some((r) => r.state !== "ended" && r.state !== "refused");
    const due = rows.some((r) => r.own_revoke === DUE);
    if (live) touchPark(seat);
    if (live || due) continue;
    if (rows.some(handEnd)) unpark(seat, "a hand ended its run");
    else {
      const got = await endPark(seat);
      for (const r of rows) r.own_revoke ??= got;
    }
  }
}

/**
 * The sleep's park as the tact reads it (orchestra-dsh-dormant.ts): a stop, a revoke or another
 * holder ended its hold — the code the sleep ends with, and no own revoke follows (a hand's end);
 * a dropped connection only loses the park, its words stay counted on the row; else null.
 */
export function parkGone(r: Run): string | null {
  const park = r.dsh ? parkOf(r.standing_id) : undefined;
  if (park && !park.gone) touchPark(park.standing);
  if (!park?.gone || !r.standing_id || !r.dormant) return null;
  const words = unpark(r.standing_id, "its hold ended", park.gone !== "dropped");
  if (park.gone === "dropped") {
    if (words) r.dormant = { ...r.dormant, seat_words: (r.dormant.seat_words ?? 0) + words };
    return null;
  }
  r.own_revoke = `park_${park.gone}`;
  return `dormant_seat_${park.gone}`;
}

/** Words to the sleeping run's seat not yet handed to a continuation. */
export const seatWordsOf = (r: Run): number =>
  r.dsh ? (parkOf(r.standing_id)?.words ?? 0) + (r.dormant?.seat_words ?? 0) : 0;

/** The parked seat goes to the continuation, which returns to it by the hold record and drains
 * its spool (hold.ts takeSpool); the words stay counted on the row until the launch holds. */
export function parkToContinuation(r: Run, words: number): void {
  const park = r.standing_id ? parkOf(r.standing_id) : undefined;
  if (!r.standing_id || !r.dormant || !park) return;
  handSeat(r.standing_id, park.key, park.url);
  unpark(r.standing_id, "a continuation returns to it", false);
  r.dormant = { ...r.dormant, seat_words: words };
}

/** Hand the main seat's live socket to the park; the session's release then finds no holder. */
export function parkHeld(): boolean {
  const s = state.standing;
  const id = s ? standingIdIn(s.realm) : null;
  const pair = s ? launchPairOf(s) : undefined;
  if (!H.holder?.alive || !H.currentKey || !H.currentUrl || !id || !pair) return false;
  parkSeat(
    H.holder,
    H.currentKey,
    H.currentUrl,
    id,
    { invite: pair.invite, room: pair.room },
    {
      name: s?.name ?? "",
      realm: s?.realm ?? "",
      karta: s?.karta ?? "",
      // `stop @handle:name` checks the owner by it (PlaceSnapshot, #7494; PR #1097 review).
      ...(H.door?.address ? { address: H.door.address } : {}),
    },
  );
  // The socket lives on in the park: the hold record's term counts from now (holdkeep.ts).
  H.heardAt = Date.now();
  H.holder = null;
  return true;
}
