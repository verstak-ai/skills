// Which session end parks its seat (graph @nks/nks-dev, nodes #13573, #10995; dshpark.ts): the
// main seat of a session the orchestrator raised for a run of its own whose continuation returns
// to the same session (orchestra-dsh-cases.ts: dsh and the headless harnesses, #5042, #7493 v9, #12963) — the
// launch pair of the session names such a run of the registry that has not ended — or a run in a
// bb thread, whatever its harness (#14753): its runtime is unloaded between turns. Its end is no
// death: the run may sleep and a word to its seat must wake it, so the death window does not
// close it — the orchestrator ends it, lets it go to the continuation, or a hand ends it.
import { inSessionScope } from "../shared/scope.ts";
import { bbCli } from "./bbcli.ts";
import { threadPark } from "./bbpark.ts";
import { ownThread } from "./bbrun.ts";
import { bbHandover } from "./bbwake.ts";
import { CFG } from "./config.ts";
import {
  endPark,
  type Park,
  parked,
  parkFrame,
  parkOf,
  parkSeat,
  touchPark,
  unpark,
} from "./dshpark.ts";
import { handSeat } from "./dshparkhand.ts";
import { doors, localSocketPathOf, standingIdIn } from "./hold.ts";
import { H } from "./holdstate.ts";
import { parkedHarness } from "./orchestra-dsh-cases.ts";
import { isOrchestraLaunch } from "./orchestra-launch.ts";
import { DUE, handEnd } from "./orchestra-own-revoke.ts";
import { readRuns, type Run } from "./orchestra-runs.ts";
import { sameRealm } from "./realms.ts";
import { launchPairOf } from "./spawned-for.ts";
import { localSocketAlive } from "./sweep.ts";
import { state } from "./transport.ts";

const OVER = new Set<Run["state"]>(["ended", "refused", "no_seat"]);

/** The launch pair of the live run whose main seat this session holds: an own process of the
 * orchestrator by the session's pair, a bb run by its thread — a turn a person opened in a sleeping
 * thread names no pair (#14753). null — none. */
function runPair(): Park["pair"] | null {
  const s = state.standing;
  if (!s) return null;
  let runs: Run[];
  try {
    runs = Object.values(readRuns(CFG.authDir));
  } catch {
    return null;
  }
  const live = runs.filter((r) => !OVER.has(r.state) && sameRealm(r.realm, s.realm));
  const thread = ownThread();
  const raised = thread
    ? live.find((r) => r.bb?.thread === thread && String(r.karta) === String(s.karta))
    : undefined;
  if (raised) return { invite: raised.pair ?? raised.invite, room: raised.room };
  const pair = launchPairOf(s);
  // A global Codex bridge may lack BB_THREAD_ID. Require the registry's exact seat
  // as well as the launch pair; another claimant of that invitation must not park (#15196).
  const id = standingIdIn(s.realm);
  const own =
    pair &&
    live.some(
      (r) =>
        parkedHarness(r.harness) &&
        (!!r.dsh || (!!r.bb?.thread && !thread && !!id && r.standing_id === id)) &&
        r.realm === pair.realm &&
        r.room === String(pair.room) &&
        (r.pair ?? r.invite) === pair.invite,
    );
  return own ? { invite: pair.invite, room: String(pair.room) } : null;
}

/** The BB thread a person opened behind this session, in whatever harness: bb unloads it between
 * turns, and only the daemon can hear and wake it then (bbpark.ts, #14829, #14879). The thread in
 * a foreign environment (bbrun.ts, #14886) is none: a park would wake the foreign thread. */
function personThread(): string | null {
  if (!inSessionScope() || isOrchestraLaunch(H.currentKey ?? "")) return null;
  return bbCli() ? ownThread() : null;
}

/** The session's main seat belongs to a live run of the orchestrator that may sleep, or to a
 * person's BB thread. */
export function parkable(): boolean {
  const s = state.standing;
  if (CFG.satellite || !s?.name || !H.holder?.alive || !H.currentKey || !H.currentUrl) return false;
  return !!standingIdIn(s.realm) && (!!runPair() || !!personThread());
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
    if (!pair) continue; // a person's thread: bbpark.ts ends it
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
export async function parkGone(r: Run): Promise<string | null> {
  const park = r.dsh || r.bb ? parkOf(r.standing_id) : undefined;
  if (park && !park.gone) touchPark(park.standing);
  if (!park?.gone || !r.standing_id || !r.dormant) return null;
  // A park has no local listener. A live one at its key belongs to a returning bridge.
  if (park.gone === "evicted") {
    const returned = await localSocketAlive(localSocketPathOf(park.key));
    if (parkOf(r.standing_id) !== park) return null;
    if (returned) {
      unpark(r.standing_id, "its session returned to it", false);
      return null;
    }
  }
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
  r.dsh || r.bb ? (parkOf(r.standing_id)?.words ?? 0) + (r.dormant?.seat_words ?? 0) : 0;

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
  const pair = runPair();
  const thread = pair ? null : personThread();
  const { holder, currentKey: key, currentUrl: url } = H;
  if (!holder?.alive || !key || !url || !id || !(pair || thread)) return false;
  const seat = {
    holder_gen: H.door?.holderGen,
    name: s?.name ?? "",
    realm: s?.realm ?? "",
    karta: s?.karta ?? "",
    // `stop @handle:name` checks the owner by it (PlaceSnapshot, #7494; PR #1097 review).
    ...(H.door?.address ? { address: H.door.address } : {}),
  };
  const beside = doors().flatMap((d) => (d.standingId && d.standingId !== id ? d.standingId : []));
  const debt = bbHandover(doors()); // what the bridge's own wake has not told yet sleeps with the seat
  const person = thread ? threadPark({ key, url, standing: id, beside, seat, thread }) : undefined;
  parkSeat(holder, key, url, id, pair, seat, { beside, person });
  void debt((raw) => parkFrame(id, raw));
  // The socket lives on in the park: the hold record's term counts from now (holdkeep.ts).
  H.heardAt = Date.now();
  H.holder = null;
  return true;
}
