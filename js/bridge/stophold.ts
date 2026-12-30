// The owner took a seat off (graph @nks/nks-dev, nodes #7439, #7440, #7493): the agent and
// its seat have one life, so taking the seat off ends the agent. A close 4001 the session did
// not expect as its own revoke or close — or such a standing_ended frame naming the main seat — is
// the stop: every door and the notification client hear the stop word, unsent batches are
// dropped to the journal (flushed, they would wake the stopped agent), the seat is released
// with its record and binding forgotten, and no automatic path takes it again (none has a
// record or a binding left; a move under way when it came says the stop word, stoppedSince).
// The name stays free: an explicit call of the stand tool stands as usual. A standing_ended frame for a
// seat beside forgets only that seat, waking nobody — unless it outran the answer of the session's
// own revoke of that seat or close of the channel: then it is that quiet own release. Wired into
// hold.ts at load (session.ts).
import { STOP, type StopWho } from "../delivery/index.ts";
import { words } from "../shared/lang.ts";
import { standingKey } from "../shared/public-address.ts";
import { cutBbWake } from "./bbwake.ts";
import { type Door } from "./door.ts";
import { noteCut, WHOLE } from "./endedseats.ts";
import { broadcast, type ChannelEvent, forgetSeat, notify, releasedAsOwn } from "./hold.ts";
import {
  currentHolderGen,
  type Frame,
  H,
  holderGenOf,
  noteEndedSeat,
  whenStopped,
} from "./holdstate.ts";
import { holdWords } from "./holdwords.ts";
import { noteHookStop } from "./orderhalt.ts";
import { dropExtra, extraPlaces, type Place } from "./places.ts";
import { releasedBySibling } from "./siblingrelease.ts";
import { standingLog } from "./store.ts";
import { log } from "./streams.ts";
import { state } from "./transport.ts";

const WHO_BY_REASON: Readonly<Record<string, StopWho>> = {
  "revoked:person": "person",
  "revoked:self": "self",
  "revoked:silent": "silent",
};
const whoOf = (reason: string): StopWho => WHO_BY_REASON[reason] ?? "other";

const stopWord = (name: string, reason: string): string => words(STOP).stopped(name, whoOf(reason));

/** What a stopped seat had not given yet stays in the journal, not in the session: it would wake the agent. */
function dropUnsent(key: string, doors: (Door | null | undefined)[]): void {
  const n = doors.reduce((sum, d) => sum + (d?.dropBatches() ?? 0), 0);
  if (n) standingLog(`stopped ${key}: ${n} undelivered frame(s) dropped, not given`);
}

function stopAgent(
  key: string,
  how: string,
  reason: string,
  order?: string,
  standingId?: string,
): void {
  const text = stopWord(state.standing?.name ?? "", reason);
  log(text);
  standingLog(`stopped ${key}: ${how}${reason ? ` (${reason})` : ""}`);
  dropUnsent(key, [H.door, ...extraPlaces().map((p) => p.door)]);
  H.stopped = { n: H.stopped.n + 1, key, text };
  const liveGen = currentHolderGen();
  noteHookStop(
    text,
    standingId || H.door?.standingId || undefined,
    liveGen?.gen ?? holderGenOf(H.currentUrl) ?? undefined,
    liveGen?.seq ?? H.holderSeq,
    order,
  );
  const ev: ChannelEvent = {
    kind: "stopped",
    key,
    text,
    ...(reason ? { reason } : {}),
    ...(order ? { order } : {}),
  };
  broadcast(ev);
  notify("error", ev);
  forgetSeat(text);
}

function stopBeside(beside: Place, reason: string): void {
  const text = stopWord(beside.standing.name ?? "", reason);
  log(`${text} — that seat beside is forgotten, the rest are held`);
  dropUnsent(beside.door.key, [beside.door]);
  dropExtra(beside.door.key, text, true, "beside");
}

/**
 * A stop order for seat `id` (stoporder.ts, graph @nks/nks-dev, node #7519): the same stop as
 * the owner taking that seat off — the main seat stops the agent, a seat beside goes alone.
 * null — no seat of this session has that id. An id unknown to a lone main seat is its own only
 * when the order is addressed to that very seat (namesMain, case #1046).
 */
export function stopSeatByOrder(
  id: string,
  by: string,
  order: string,
  to: Addressed = {},
): "main" | "beside" | null {
  const reason = by ? `revoked:${by}` : "";
  const seat = seatOf(id, to);
  if (seat === "main" && H.currentKey)
    stopAgent(H.currentKey, `stop order ${order}`, reason, order, id);
  else if (seat && seat !== "main") stopBeside(seat, reason);
  return seat === null ? null : seat === "main" ? "main" : "beside";
}

/**
 * The stop order for seat `id` is this session's (stoporder.ts, after holdsSeat): from now the
 * doors it stops give nothing — what waited is dropped, as the stop itself would — until the stop
 * is given. The main seat stops the whole session, so every door of it, seats beside included; a
 * seat beside — its own door. The doors' keys back for liftCut.
 */
export function heardStop(id: string, to: Addressed = {}): string[] {
  const seat = seatOf(id, to);
  const doors = seat === "main" ? [H.door, ...extraPlaces().map((p) => p.door)] : [seat?.door];
  const held = doors.filter((d): d is Door => !!d);
  // The main seat's stop is the session's: a seat beside stood after it is cut too.
  const keys = [...held.map((d) => d.key), ...(seat === "main" ? [WHOLE] : [])];
  noteCut(keys);
  for (const d of held) {
    cutBbWake(d);
    dropUnsent(d.key, [d]);
    d.stale.drop();
  }
  return keys;
}

/** The session's seat with this id: the main one, one beside, or none. */
function seatOf(id: string, to: Addressed): Place | "main" | null {
  const beside = extraPlaces().find((p) => p.door.standingId === id);
  if (beside) return beside;
  return H.door && H.currentKey && namesMain(id, to) ? "main" : null;
}

/** Whether the order is this session's: by its seat's known id, or — `framed`, on this channel's socket — as seatOf. */
export const holdsSeat = (id: string, framed: boolean, to: Addressed = {}): boolean =>
  framed
    ? seatOf(id, to) !== null
    : H.door?.standingId === id || extraPlaces().some((p) => p.door.standingId === id);

/** One seat of a live channel taken off (api: standing_ended {standing_id, by | reason}). */
function seatEnded(key: string, frame: Frame): void {
  const id = noteEndedSeat(standingKey(frame.realm, frame.standing_seq));
  const reason =
    typeof frame.by === "string"
      ? `revoked:${frame.by}`
      : frame.reason === "silent"
        ? "revoked:silent"
        : "";
  const beside = id ? extraPlaces().find((p) => p.door.standingId === id) : undefined;
  if (beside) {
    // The frame outran the answer of the session's own revoke of that seat or close of the channel.
    const own = H.closingOwn
      ? holdWords().closedOwn()
      : H.revokingBeside.has(beside.door.key)
        ? holdWords().revokedOwn()
        : null;
    if (own) {
      log(
        `seat beside ${beside.door.key} released quietly (standing_ended arrived before the answer)`,
      );
      return dropExtra(beside.door.key, own, true, "own");
    }
    return stopBeside(beside, reason);
  }
  if (!namesMain(id, frame))
    return log(`standing_ended for seat ${id || "unnamed"}, not one this bridge knows — ignored`);
  if (releasedAsOwn("standing_ended")) return; // the frame outran the answer of the session's own revoke or close
  stopOrSibling(key, "standing_ended", reason, id);
}

/** The session's own release by its other bridge is no stop (siblingrelease.ts, #11496). */
function stopOrSibling(key: string, what: string, reason: string, id = H.door?.standingId): void {
  if (!releasedBySibling(id || null, reason, what)) return stopAgent(key, what, reason);
  forgetSeat(holdWords().revokedOwn());
}

/** Whom a frame or an order is addressed to (api: to_standing_id, to_standing). */
export interface Addressed {
  to_standing_id?: unknown;
  to_standing?: unknown;
}

/**
 * Whether a standing_ended frame or a stop order names the main seat (case #1046): by its known
 * id; the id not learnt and no seat beside — addressed to the very seat it ends (to_standing_id,
 * and the main seat's name if it names one). One naming no seat, or a seat the bridge cannot
 * tell for its own, stops nobody: the owner's 4001 on the seat's socket still does.
 */
function namesMain(id: string, to: Addressed): boolean {
  const main = H.door?.standingId;
  if (!id || main) return !!id && main === id;
  if (extraPlaces().length > 0) return false;
  const toId = typeof to.to_standing_id === "string" ? to.to_standing_id : "";
  const name = typeof to.to_standing === "string" ? to.to_standing.replace(/^.*:/, "") : "";
  return toId === id && (!name || name === (state.standing?.name ?? ""));
}

whenStopped((key, code, reason, ended) =>
  ended ? seatEnded(key, ended) : stopOrSibling(key, `close ${code}`, reason),
);
