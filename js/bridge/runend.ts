// The seat's end at the session's end (graph @nks/nks-dev, nodes #4895, #6573, #6593, #6649,
// #7493), once per session: called by the leave (session.ts) or earlier by the OpenCode plugin's
// `end` method ending a lead subagent, whose outcome then reaches the parent, or a deleted session.
import { method, RUN_END } from "../delivery/index.ts";
import { words } from "../shared/lang.ts";
import { currentScope, scoped } from "../shared/scope.ts";
import { ownPidAlive } from "../shared/seam-entrance.ts";
import { awayAnnounced } from "./away.ts";
import { bbThread, seatless } from "./bbrun.ts";
import {
  leaveJoinedCases,
  ownPlaces,
  type Revokes,
  revokeSatellitePlaces,
  satellitePlaces,
} from "./caseexit.ts";
import { CFG } from "./config.ts";
import { heirOf, passTo } from "./conversationjoin.ts";
import { heldSince, recordAt, seatKeyOf } from "./deadseat.ts";
import { closeDeadSeats } from "./deadstop.ts";
import { parkable, parkHeld } from "./dshparkend.ts";
import { END_EVENTS, type EndEvent, reportEnd } from "./endreport.ts";
import { endOnWord } from "./endword.ts";
import { localSocketPathOf, releaseStanding, standingIdIn } from "./hold.ts";
import { keepHoldRecord } from "./holdkeep.ts";
import { dropHoldRecord, type HoldRecord, readHoldRecord, sessionOfBridge } from "./holdrecord.ts";
import { H } from "./holdstate.ts";
import { holdLate } from "./latehold.ts";
import { leavingLine, released } from "./muxhold.ts";
import { handoverPauseKey, suspended } from "./pauserecord.ts";
import { releaseSatelliteClaims } from "./satellite.ts";
import { endSatellite } from "./satend.ts";
import { sessionLivesElsewhere } from "./sessionlive.ts";
import { resumeByOrigin } from "./standdelivery.ts";
import { publishStatusTo } from "./status.ts";
import { statusAddress } from "./statusaddr.ts";
import { sleep } from "./store.ts";
import { log } from "./streams.ts";
import { localSocketAlive } from "./sweep.ts";
import { letGo, type Standing, state } from "./transport.ts";
import { type JsonRpcMessage } from "./types.ts";
import { flushUsage, usagePlace } from "./usage.ts";

/** Seats at the run's end: failed, confirmed revoked, gone only by the reply's prose (caseexit.ts, №664). */
export type RunEnd = Revokes;

const R = scoped(() => ({
  run: null as Promise<RunEnd> | null,
  /** the run's seats and busy address while a handover pause lasts */
  held: null as { places: Standing[]; addr: { url: string } | null } | null,
  /**
   * the session's own seats left on the board at its end, their platform ids by key, the status
   * address of their socket, and its address when the main seat is among them: the death
   * window's; `now` — a satellite's, it has no window
   */
  dead: null as Dead | null,
  /**
   * how a seat answered after the run's end goes — never by a socket: with the death window
   * (the run ended closing its seats), at once (a satellite's end), or into the hold record
   * for the return (a handover, a pause or an announced absence: latehold.ts)
   */
  late: null as "window" | "now" | "hold" | null,
  /** the platform ids of the seats this run's end covered — the plugin's `end` answers them */
  ids: [] as string[],
}));

interface Dead {
  places: Standing[];
  ids: Map<string, string | null>;
  /** when each seat's hold record was written at the run's end: a newer one is a later life (heldSince) */
  eras: Map<string, number | null>;
  status: string | null;
  socket: string | null;
  now?: boolean;
  /** The session's main seat by its hold identity: only its end leaves the role's mark (prevrole.ts). */
  mainKey?: string | null;
}

/**
 * Release the session's seat; the answer — satellite seats that failed to revoke and those it revoked.
 * handover — the daemon hands seats to a successor: a non-satellite seat stays open.
 * now — the harness ended the agent (its session deleted): its own seats are revoked at once.
 */
export function closeRun(
  why: string,
  handover: boolean,
  now = false,
  event: EndEvent | null = null,
  by: string | null = null,
): Promise<RunEnd> {
  return (R.run ??= (async () => {
    // Socket and key go FIRST, before any network call: a harness killing us soon must not find a live key (graph @nks/nks-dev, node #4895).
    // Else the watchdog would follow a dead socket; case exits and revoke are session calls, no socket needed.
    const addr = statusAddress();
    const places = satellitePlaces();
    // A satellite's own socket and seat ids, before the release forgets them: its end is reported
    // by that token (satend.ts).
    const satSocket = CFG.satellite ? H.currentUrl : null;
    const satIds = new Map(places.map((s) => [s, standingIdIn(s.realm)]));
    // A satellite paused for a plugin reload (suspend.ts) keeps seat, cases and busy for the new bridge.
    const paused = suspended();
    const closing = (!handover || CFG.satellite) && !paused;
    const spent = closing || paused ? usagePlace() : null;
    // The agent's end closes its seat (graph @nks/nks-dev, node #7493): at once on the harness's
    // word, else after the death window (endDeadRun) — not on an announced absence or a handover.
    // A seatless run (bbrun.ts) took none: its end sends none (case №6388). Under bb an end with
    // no word of the harness (SIGTERM of its idle sweeper) is a transport restart: bb raises the
    // same session again on the thread's next message — the seat waits as on an announced absence.
    // The seat of an orchestrator's own run is parked, neither closed by the window nor left
    // unheard: the run may sleep, and a word to its seat must reach the machine (dshparkend.ts,
    // #13573, #14753); so is a person's bb thread of a harness that hears itself (#14829). Parked here, at the decision: a holder gone between the check and the park
    // leaves the seat to the ordinary path, never to nobody (PR #1096 review).
    // A live neighbour of the conversation that joined the seat takes it over: no sleep (#14878).
    const key = H.currentKey;
    // A replacement may live outside this daemon. Only release the old transport (#14879).
    const replaced = !now && !CFG.satellite && !paused && !handover && H.door?.superseded;
    const heir = now || CFG.satellite || paused || handover || replaced ? null : heirOf(key);
    const park =
      !replaced &&
      !heir &&
      !now &&
      !CFG.satellite &&
      !paused &&
      !handover &&
      !awayAnnounced() &&
      parkable() &&
      parkHeld();
    if (park) log(`${why}: the seat parked: its run or bb thread sleeps (#13573, #14829)`);
    const restart = !now && !replaced && !!bbThread() && !park;
    if (restart && !CFG.satellite && !handover)
      log(
        `${why} under bb thread ${bbThread()} without the harness's end — a transport restart, the seat is kept`,
      );
    const away = awayAnnounced() || restart || !!heir;
    const mortal = !CFG.satellite && !paused && !handover && !away && !seatless() && !park;
    // A satellite's end is its death, as the harness's word is: a seat answered late goes at once (lateSeat).
    R.late = mortal && !now ? "window" : (CFG.satellite || mortal) && !paused ? "now" : "hold";
    const dying = mortal && !!H.currentKey;
    // The replacement owns only the main seat. A seat beside it still needs its death window.
    const own = dying ? ownPlaces().filter((s) => !replaced || seatKeyOf(s) !== key) : [];
    // Platform ids before the release forgets the doors: the stop's ended[] names seats by them.
    const ids = new Map(own.map((s) => [seatKeyOf(s), standingIdIn(s.realm)]));
    R.ids = [...satIds.values(), ...ids.values()].filter((id): id is string => !!id);
    // The main seat's socket — its token ends the seat on the word or after the window (deadstop.ts).
    const socket = own[0] && own[0] === state.standing ? H.currentUrl : null;
    const ended = dying && now;
    // Under bb the seat kept here waits on the api too: the vest with a reason not deleted (#12759).
    const waits =
      restart && !heir && !CFG.satellite && !handover && !paused && !seatless() && state.standing
        ? H.currentUrl
        : null;
    // A satellite keeps no hold record; others keep it with the term counted from now (graph
    // @nks/nks-dev, node #6649) — the agent's end too, until its revoke is confirmed.
    if (!CFG.satellite && !replaced) keepHoldRecord();
    const eras = new Map(own.map((s) => [seatKeyOf(s), recordAt(seatKeyOf(s))]));
    // On the dispatcher the cleared busy line goes in the tact before the unsubscribe (#8620 v11).
    const line = addr && closing && !replaced ? leavingLine(addr.url) : "none";
    // A paused seat keeps its busyness even if nobody takes the handover socket.
    // The end at once (the harness's word, a satellite's end) is the agent's: its watchdogs
    // open no turn more (the end gate, #11359); a death window's end is not known yet. Which
    // seats are gone the server's ended[] says (endreport.ts, muxlifecheck.ts).
    releaseStanding(why, CFG.satellite && !paused, false, ended, paused, R.late === "now");
    if (heir && key) passTo(heir, key, resumeByOrigin);
    if (paused) R.held = { places, addr };
    if (waits) await reportEnd(waits, "process_died", { vestOnly: true });
    // The satellite leaves its cases while still on the board; the last usage snapshot goes before revoke
    // (graph @nks/nks-dev, nodes #6573, #6593, #6401). On a daemon change without a pause the lost
    // seat closes too; a handover with a live bridge pauses itself (daemon.ts, pauseForHandover).
    await Promise.all([paused ? null : leaveJoinedCases(), flushUsage(spent)]);
    let end: RunEnd = paused
      ? { failed: [], revoked: [], probably: [] }
      : await endSatellite(places, satSocket, event ?? "subagent_ended", satIds);
    if (CFG.satellite && !paused)
      releaseSatelliteClaims(end.failed.length > 0 || end.probably.length > 0);
    const status = replaced ? null : (addr?.url ?? null);
    // The end awaited its exits: a seat another bridge of this home took meanwhile is not ended
    // and its record not touched — the death window's guard (notHeldAgain); one of another
    // machine is kept by the stop by this socket's token (endword.ts, #9232).
    const free = ended ? await notHeldAgain(own, eras) : own;
    let left = own;
    if (ended) {
      const sock = free[0] === own[0] ? socket : null;
      ({ end, left } = await endOnWord(free, sock, ids, event ?? "session_closed", by));
    }
    if (dying && left.length) {
      const mainKey = own[0] && own[0] === state.standing ? seatKeyOf(own[0]) : null;
      const sock = left[0] === own[0] ? socket : null;
      const mine = { places: left, ids, eras, status, socket: sock, mainKey };
      R.dead = R.dead ? withLate(mine, R.dead) : mine;
    }
    // Busyness ends with the session, else the board shows a doer where nobody is; a satellite's
    // goes even on handover (it has no return from disk).
    if (addr && line === "post") await publishStatusTo(addr.url, "", 3000).catch(() => {});
    if (line === "tick") await released(1000);
    return end;
  })());
}

/**
 * A satellite's next run in the same process after this run's end (Claude Code shares the process
 * by entry name; graph @nks/nks-dev, node #11271): the seat the end closed is not returned to,
 * its revoke confirmed or not — unconfirmed, it lapses by the channel's term. The end (capped)
 * is awaited, then forgotten: the next run stands as a fresh one.
 */
export async function nextRunAfterEnd(): Promise<void> {
  if (!CFG.satellite || !R.run || R.late !== "now") return;
  await R.run.catch(() => {});
  if (!R.run) return; // a parallel stand forgot it first
  log(`a run after the end of ${state.standing?.name ?? "the former run"} stands anew (#11271)`);
  Object.assign(R, { run: null, late: null });
  Object.assign(state, { standing: null, standingSession: null });
}

/**
 * A connect answered after the run's end (case №677) never opens a socket — nobody is left to
 * listen. The agent died while it was in flight: the seat joins the death window, which ends it
 * by that socket's token; a satellite's goes the same way at once — it has no window, its end is
 * its death; a run keeping its seats keeps this one in the hold record. `id` — the seat's
 * platform id from the reply, `binding` — the reply's own receipt of it. false — the run goes on:
 * hold it as ever.
 */
export function lateSeat(
  seat: Standing,
  socket: string,
  status: string | null,
  id: string | null,
  binding?: HoldRecord["binding"],
): boolean {
  if (!R.run || !R.late) return false;
  if (R.late === "hold") {
    holdLate(seat, socket, status, binding);
    return true;
  }
  const key = seatKeyOf(seat);
  const others = R.dead?.places.filter((s) => seatKeyOf(s) !== key) ?? [];
  const ids = new Map(R.dead?.ids ?? []).set(key, id);
  const eras = new Map(R.dead?.eras ?? []).set(key, recordAt(key));
  const mainKey = R.dead?.mainKey ?? null;
  R.dead = { places: [seat, ...others], ids, eras, status, socket, now: R.late === "now", mainKey };
  log(
    `${key}: connect answered after the run's end — no socket opened, it ends ${R.late === "now" ? "at once" : "with the window"}`,
  );
  return true;
}

/**
 * The end's own snapshot over a seat a connect answered while the end awaited its revokes
 * (lateSeat): the late seat, its id and its newer token stay first (case №2264).
 */
function withLate(mine: Dead, late: Dead): Dead {
  const keys = new Set(late.places.map(seatKeyOf));
  return {
    ...late,
    places: [...late.places, ...mine.places.filter((s) => !keys.has(seatKeyOf(s)))],
    ids: new Map([...mine.ids, ...late.ids]),
    eras: new Map([...mine.eras, ...late.eras]),
    mainKey: mine.mainKey ?? late.mainKey ?? null,
  };
}

/**
 * A daemon handover pause the bridge did not return to: the thin bridge left (stdin
 * closed, bye, death) in the handover window, the seat untaken — the run ends as
 * without a pause. A live bridge is waited for up to `waitMs`.
 */
export async function endUnreturnedPause(bridgePid: number, waitMs: number): Promise<void> {
  const key = handoverPauseKey();
  const held = R.held;
  if (!key || !held) return;
  const until = Date.now() + waitMs;
  for (;;) {
    if (handoverPauseKey() !== key || !readHoldRecord(key)) return; // the harness confirmed the pause, the end already happened
    if (await localSocketAlive(localSocketPathOf(key))) return; // the successor took the seat back
    if (!ownPidAlive(bridgePid)) break;
    if (Date.now() > until) return log(`handover pause of ${key}: the bridge lives on — kept`);
    await sleep(200);
  }
  log(`handover pause of ${key}: the bridge left in the handover window — the run ends`);
  dropHoldRecord(key);
  await leaveJoinedCases();
  const { failed } = await revokeSatellitePlaces(held.places);
  if (failed.length) log(`handover pause of ${key}: NOT revoked ${failed.join(", ")}`);
  if (held.addr) await publishStatusTo(held.addr.url, "", 3000).catch(() => {});
}

/**
 * The agent died — its session ended without an announced absence (graph @nks/nks-dev, node
 * #7493): after the window (a reconnect of MCP must not kill the seat) the seats no live bridge
 * holds again are closed — the whole channel by its dead socket's token, else by the server's
 * board (deadstop.ts); a hold record goes with a confirmed end only. Also the repeat of an end
 * whose revoke failed, and a satellite's seat answered late (no window). The daemon calls it in
 * the session's scope after the session ended; a full bridge's process ends with its session
 * and keeps none.
 */
export async function endDeadRun(waitMs: number): Promise<void> {
  if (!deathPending()) return;
  try {
    await closeDeadRun(waitMs);
  } finally {
    // The window reads the board and revokes through this session, so the leave deferred
    // its upstream close (session.ts): it ends only now (#9174).
    await letGo("the run's death window ended");
  }
}

/** The agent's run ended (not a handover, a pause or an announced absence): its seat is gone. */
export const runEnded = (): boolean => R.run !== null && R.late === "now";

/** A death window is pending: the session's upstream session must outlive the leave (session.ts). */
export const deathPending = (): boolean => !!R.dead?.places.length;

async function closeDeadRun(waitMs: number): Promise<void> {
  const dead = R.dead;
  R.dead = null;
  if (!dead?.places.length) return;
  if (!dead.now) await sleep(waitMs);
  // The harness session lives in another instance on this daemon (case №6388 [28]): that one
  // holds the seat or takes it back — this instance's death does not end it.
  const harness = sessionOfBridge();
  if (sessionLivesElsewhere(harness, currentScope())) {
    for (const s of dead.places)
      log(`${seatKeyOf(s)}: harness session ${harness} lives in another instance — not closed`);
    return;
  }
  const kept = await notHeldAgain(dead.places, dead.eras);
  const [first] = dead.places;
  const main = dead.socket && kept[0] === first ? { seat: first, socket: dead.socket } : null;
  if (kept.length) await closeDeadSeats(kept, main, dead.status, dead.ids, dead.mainKey ?? null);
}

/** The seats no live bridge holds again since this run's end (`eras`): only those are this run's to close. */
async function notHeldAgain(
  places: Standing[],
  eras: Map<string, number | null>,
): Promise<Standing[]> {
  const kept: Standing[] = [];
  for (const s of places) {
    const key = seatKeyOf(s);
    if (await localSocketAlive(localSocketPathOf(key))) log(`${key} is held again — not closed`);
    // Taken back and left again in the window (an announced absence, a death with its own window).
    else if (heldSince(key, eras.get(key)))
      log(`${key}: held again after this run's end — its window is not this run's, not closed`);
    else kept.push(s);
  }
  return kept;
}

/**
 * The plugin's `end` method — for a seat not on pause: a satellite's run ends; another
 * session's agent ended (its session deleted) and its own seats are revoked at once. The
 * answer — what failed to revoke and what this bridge revoked itself (the launcher's revoke
 * then goes nowhere, #7599).
 */
export function localEnd(msg: JsonRpcMessage): Promise<JsonRpcMessage> | null {
  if (msg?.method !== method("end")) return null;
  const answer = (result: unknown): JsonRpcMessage => ({ jsonrpc: "2.0", id: msg.id, result });
  if (suspended()) return Promise.resolve(answer({ ended: false }));
  const params = msg.params as { event?: unknown; by?: unknown } | undefined;
  const event = END_EVENTS.find((e) => e === params?.event) ?? null;
  // Who archived the session (the end word's kind, #12823): a short word, else none.
  const by = typeof params?.by === "string" && /^[a-z_]{1,32}$/.test(params.by) ? params.by : null;
  return closeRun(words(RUN_END).pluginEnd(), false, true, event, by)
    .then(({ failed, revoked, probably, seats }) =>
      answer({
        ended: true,
        failed,
        revoked,
        probably,
        ids: R.ids,
        ...(seats?.length ? { seats } : {}),
      }),
    )
    .catch((e: Error) => answer({ ended: false, word: e.message }));
}
