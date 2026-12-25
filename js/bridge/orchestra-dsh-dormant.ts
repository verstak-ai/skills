// Dormancy of raised dsh/headless/bb runs (#10995, #12904, #15067).
import { caseRealm } from "../delivery/case-label.ts";
import { ORCHESTRA } from "../delivery/index.ts";
import { words } from "../shared/lang.ts";
import { parkGone, parkToContinuation } from "./dshparkend.ts";
import { continueOpenCode } from "./exec-continue.ts";
import { autoPermitted } from "./orchestra-auto.ts";
import { seatLives } from "./orchestra-bb-idle.ts";
import { archiveEndedBb, wakeBb } from "./orchestra-bb-proc.ts";
import { type CaseEntry, readCaseHistory, readCaseStatus } from "./orchestra-case-read.ts";
import { judgeShare } from "./orchestra-case-share.ts";
import { childTold, childWake, noteChildren } from "./orchestra-child-cases.ts";
import * as auto from "./orchestra-dormant-auto.ts";
import {
  judgeCallShare,
  otherCases,
  pageConsumed,
  pendingDormantShare,
  readErrorWhy,
  rejudgeDormantShare,
} from "./orchestra-dormant-share.ts";
import { caseLed } from "./orchestra-dsh-cases.ts";
import {
  callSeats,
  claimedOnPage,
  ownInvite,
  pairFor,
  SHARE_CLAIMED,
} from "./orchestra-dsh-reinvite.ts";
import { entryCursor, judge, wakesBy } from "./orchestra-dsh-wake.ts";
import { launchBridged } from "./orchestra-headless-run.ts";
import type { Launchers } from "./orchestra-launcher-types.ts";
import { markDue } from "./orchestra-own-revoke.ts";
import { passOn, type ReturnPass } from "./orchestra-pass.ts";
import { homeLine } from "./orchestra-raise-gates.ts";
import { resolveInvite } from "./orchestra-resolve.ts";
import { PASSING_READS, roleRefusal } from "./orchestra-role.ts";
import { runBriefMode } from "./orchestra-run-mode.ts";
import { readRuns, type Run, runIdentity } from "./orchestra-runs.ts";
import { sessionSleepable } from "./orchestra-sleepable.ts";
import { wakeFailed } from "./orchestra-wake-fail.ts";
import { wakeBrief, wakeName, wakeOf } from "./orchestra-wake-word.ts";
import { DORMANT_WINDOW_MS } from "./orchestra-window.ts";

export { readErrorWhy } from "./orchestra-dormant-share.ts";
export { dshSleepable } from "./orchestra-sleepable.ts";
const w = () => words(ORCHESTRA);
/** An exit end that is a stop order's (exec-exit.ts): our own exit stop ended the seat. */
const SEAT_GONE = new Set(["own_stop_expired"]);

/** A foreign stop's status word: an open order was merely ordered, a closed one has its outcome. */
const stopElsewhere = (state: string): string =>
  state === "issued" || state === "accepted" ? "stop_ordered_elsewhere" : `stop_${state}_elsewhere`;

/** Arm dormancy on a cleanly exited run whose case is open (#10995). */
export async function goDormant(
  base: string,
  token: string,
  r: Run,
  boundary?: string[],
): Promise<boolean> {
  if (!sessionSleepable(r) || r.tree?.state !== "ready") return false;
  if (boundary && !boundary.includes(r.realm))
    return (judgeShare(r, "unknown", "graph outside the boundary"), false);
  // A foreign stop, once read, is sticky (#10995 review 5): no sleep arms under it — the
  // row's end stands whatever the case says.
  if (r.foreign_stop) return (judgeShare(r, "unknown", "a stop order of another hand"), false);
  const seats = callSeats(r);
  const sleepOnError = (e: unknown): boolean => {
    judgeShare(r, "unknown", `read failed: ${(e as Error).message}`);
    // Transient refusal: sleep on the invite floor with share_pending; tact retries (#10995).
    const exitFrom = !r.dsh && !r.bb && r.state !== "ended" ? r.state : undefined;
    r.state = "dormant";
    r.why = readErrorWhy(e);
    r.dormant = {
      since: new Date().toISOString(),
      cursor: Math.max(r.invite, r.dormant?.cursor ?? 0),
      seats,
      share_pending: true,
      ...(r.dormant?.children ? { children: r.dormant.children } : {}),
      ...(exitFrom ? { exit_from: exitFrom } : {}),
    };
    return true;
  };
  let read: { entries: CaseEntry[]; cursor: number };
  try {
    // A dsh run sleeps whatever its calling case says: the platform's composition signal retires
    // it (orchestra-dsh-cases.ts, #5042).
    if (!caseLed(r) && (await readCaseStatus(base, token, r.room)) !== "open")
      return (judgeShare(r, false, "case closed"), false);
    read = await readCaseHistory(base, token, r.room);
  } catch (e) {
    if (r.foreign_stop) return false;
    return sleepOnError(e);
  }
  if (r.foreign_stop) return (judgeShare(r, "unknown", "a stop order of another hand"), false);
  // The seat walked out of the case by itself: a left with reason leave after the call's
  // last joined is the agent's own farewell (#4929, #10995 review 2).
  const lastJoined = Math.max(
    0,
    ...read.entries
      .filter(
        (e) =>
          e.kind === "joined" && !!e.author_standing_id && seats.includes(e.author_standing_id),
      )
      .map((e) => e.n),
  );
  if (
    read.entries.some(
      (e) =>
        e.kind === "left" &&
        e.reason === "leave" &&
        !!e.author_standing_id &&
        seats.includes(e.author_standing_id) &&
        e.n > lastJoined,
    )
  ) {
    r.why = "dormant_seat_left";
    judgeShare(r, false, "the seat left the case");
    return false;
  }
  // The call's ownerless invite already holds another live seat — the platform's 409
  // spawned_for_claimed to a continuation on it: the share went on without this call.
  const own = ownInvite(read.entries, seats);
  if (own && "claimed" in own) {
    r.why = SHARE_CLAIMED;
    judgeShare(r, false, "the share went on with another seat");
    return false;
  }
  // The cursor lands on the seat's own last word that is not a left: a said that came after
  // the agent's last move but before this read must still wake — a spurious wake is cheaper
  // than a lost word — and the technical left of our own exit stop never serves as the
  // cursor (#10995 review). No word of the call's seats — the invite's number is the floor,
  // and the cursor never walks back.
  const seatLast = [...read.entries]
    .reverse()
    .find(
      (e) => e.author_standing_id && seats.includes(e.author_standing_id) && e.kind !== "left",
    )?.n;
  const asks: Record<string, string> = {};
  for (const e of read.entries)
    if (e.kind === "ask" && e.author_standing_id && seats.includes(e.author_standing_id))
      asks[e.n] = e.author_standing_id;
  const karta = read.entries.find((e) => e.n === r.invite)?.to_karta_node_id;
  // No share is judged for a dsh run (#5042, #10995 v15): the platform's composition retires it —
  // a seat it can speak of: a run whose seat is not known does not sleep.
  if (caseLed(r) && !seats.length)
    return (judgeShare(r, "unknown", "the run's seat is not known"), false);
  // A seat a stop order ended (our exit stop, the seat read ended order_expired) — the stop order
  // is the end (#5042); an order read merely expired leaves the seat and the sleep.
  if (caseLed(r) && SEAT_GONE.has(r.why ?? "") && r.stop_outcome !== "expired")
    return (judgeShare(r, "unknown", "a stop order ended the seat"), false);
  if (caseLed(r)) judgeShare(r, true, "retired only by the platform's composition signal");
  else
    try {
      await noteChildren(base, token, r);
      if (!judgeCallShare(r, read.entries, seats, karta ?? r.dormant?.karta)) return false;
    } catch (e) {
      return sleepOnError(e);
    }
  // A waking word before the seat's last word whose body has not landed holds the cursor
  // before it: its later body is the same number, and a cursor past it would drop the word.
  const role = karta ?? r.dormant?.karta;
  const { cursor, seen } = entryCursor(
    read.entries,
    wakesBy(new Set(seats), role, asks, read.entries),
    seatLast ?? 0,
    Math.max(r.invite, r.dormant?.cursor ?? 0),
  );
  r.state = "dormant";
  r.dormant = {
    since: new Date().toISOString(),
    cursor,
    seats,
    ...(karta ? { karta } : {}),
    asks,
    ...(seen.length ? { seen } : {}),
    ...(r.dormant?.children ? { children: r.dormant.children } : {}),
    ...auto.dormantAutoFields(r, read.entries, seats),
  };
  return true;
}

/** The tact's ended dsh rows sleep too (#10995) — except a stop ordered elsewhere, which is a
 * wind-down: its end stays an end. Called where a tact settles stops into ends synchronously.
 * A graph outside the daemon's present boundary is not read at all (goDormant). */
export async function dormantFromEnds(
  base: string,
  token: string,
  runs: Record<string, Run>,
  boundary?: string[],
): Promise<void> {
  for (const r of Object.values(runs))
    if ((r.dsh || r.bb) && r.state === "ended" && !r.foreign_stop && r.tree?.state === "ready")
      await goDormant(base, token, r, boundary);
}

/** One tact over dormant rows (#10995): read cases, wake continuations, end closed/revoked sleeps. */
export async function stepDormant(...args: Parameters<typeof stepSleeps>): Promise<string[]> {
  const sleeping = Object.values(args[3]).filter((r) => r.state === "dormant");
  const out = await stepSleeps(...args);
  for (const r of sleeping) markDue(r);
  await archiveEndedBb(args[3]);
  return out;
}

/** The row moved under a read: another writer ended or re-armed it, or the caller left. */
function superseded(authDir: string, key: string, r: Run, gone?: { gone: boolean }): boolean {
  const now = readRuns(authDir)[key];
  return (
    !!gone?.gone ||
    now?.state !== "dormant" ||
    !!now.foreign_stop ||
    !!r.foreign_stop ||
    runIdentity(now) !== runIdentity(r)
  );
}

async function stepSleeps(
  authDir: string,
  base: string,
  token: string,
  runs: Record<string, Run>,
  /** Read already, or read here once a word wakes a run (#14681). */
  cards: Launchers | (() => Promise<Launchers>),
  gone?: { gone: boolean },
  now = Date.now(),
  launch: typeof launchBridged = launchBridged,
  boundary?: string[],
  oc: (r: Run, wake: number | null, pass: ReturnPass) => Promise<string> = continueOpenCode,
): Promise<string[]> {
  const out: string[] = [];
  for (const [key, r] of Object.entries(runs)) {
    if (boundary && !boundary.includes(r.realm)) continue;
    if (gone?.gone) break;
    const raisedLine = await auto.deliverRaisedAuto({ authDir, base, token, key, r, gone, now });
    if (raisedLine) out.push(w().leadRow(r.realm, r.room, r.invite, raisedLine));
    if (r.state !== "dormant" || (!r.dsh && !r.bb && r.harness !== "opencode") || !r.dormant)
      continue;
    // The sticky foreign stop ends the sleep before anything else: no read, no wake, no
    // window — the row ends by the field alone (#10995 review 5).
    if (r.foreign_stop) {
      r.state = "ended";
      r.why = stopElsewhere(r.foreign_stop.state);
      out.push(w().leadRow(r.realm, r.room, r.invite, r.why));
      continue;
    }
    let sleep = r.dormant;
    // A dsh run has no window: the platform's composition signal retires it (#5042).
    if (!caseLed(r) && now - Date.parse(sleep.since) > DORMANT_WINDOW_MS) {
      r.state = "ended";
      r.why = "dormant_window";
      out.push(w().leadRow(r.realm, r.room, r.invite, r.why));
      continue;
    }
    // The parked seat's hold ended by a hand (dshparkend.ts, #13573): the sleep ends with it.
    const byHand = parkGone(r);
    if (byHand) {
      r.state = "ended";
      r.why = byHand;
      out.push(w().leadRow(r.realm, r.room, r.invite, r.why));
      continue;
    }
    sleep = r.dormant ?? sleep;
    let entries: CaseEntry[];
    let claimed: boolean;
    try {
      // A closed calling case ends no dsh sleep: the composition signal does (#5042).
      if (!caseLed(r) && (await readCaseStatus(base, token, r.room)) !== "open") {
        r.state = "ended";
        r.why = "dormant_case_closed";
        out.push(w().leadRow(r.realm, r.room, r.invite, r.why));
        continue;
      }
      if (!(await pendingDormantShare(base, token, r))) {
        out.push(w().leadRow(r.realm, r.room, r.invite, r.why ?? ""));
        continue;
      }
      sleep = r.dormant ?? sleep;
      // A sleep armed on a transient refusal carries no wake caches: one read from the invite
      // itself re-establishes them — the role's uuid from the invite entry, the seat's own
      // asks — before the judgement, which always starts at the cursor and never walks it
      // down (#10995 review 2).
      const unestablished = r.dormant.asks === undefined;
      entries = (
        await readCaseHistory(
          base,
          token,
          r.room,
          unestablished ? Math.max(0, r.invite - 1) : (sleep.cursor ?? 0),
        )
      ).entries;
      if (unestablished) {
        const seats = new Set(sleep.seats ?? []);
        const asks: Record<string, string> = {};
        for (const e of entries)
          if (e.kind === "ask" && e.author_standing_id && seats.has(e.author_standing_id))
            asks[e.n] = e.author_standing_id;
        const karta = entries.find((e) => e.n === r.invite)?.to_karta_node_id;
        r.dormant = { ...sleep, ...(karta ? { karta } : {}), asks };
        delete r.why;
      }
      claimed = await claimedOnPage(base, token, r, entries);
    } catch (e) {
      r.why = readErrorWhy(e);
      if (sleep.share_pending) judgeShare(r, "unknown", `read failed: ${(e as Error).message}`);
      out.push(w().leadRow(r.realm, r.room, r.invite, `${r.why} (${(e as Error).message})`));
      continue;
    }
    // Another seat came in on the call's ownerless invite: the share is carried, the sleep ends
    // on the page alone, waking word or not (PR review, #10995).
    if (claimed) {
      r.state = "ended";
      r.why = SHARE_CLAIMED;
      out.push(w().leadRow(r.realm, r.room, r.invite, r.why));
      continue;
    }
    // A dsh run's calling case closing is no end (#5042): only the cursor moves past it.
    const verdict = judge(entries, sleep.cursor ?? 0, r, !caseLed(r));
    // A word to the parked seat wakes as a waking entry does (#13573); an end on the page wins.
    const wakeN = "wake" in verdict ? verdict.wake.n : null;
    const quiet = wakeN === null && !("end" in verdict);
    if (quiet && "cursor" in verdict) {
      const checked = await auto.rejudgeUnfinished({
        authDir,
        base,
        token,
        key,
        r,
        entries,
        cursor: verdict.cursor,
        prevCursor: sleep.cursor ?? 0,
        gone,
        now,
      });
      if (checked.line) out.push(w().leadRow(r.realm, r.room, r.invite, checked.line));
      if (checked.stop) continue;
      sleep = r.dormant ?? sleep;
    }
    const child = quiet
      ? await childWake(base, token, r, (why) =>
          out.push(w().leadRow(r.realm, r.room, r.invite, why)),
        )
      : null;
    const wake = "end" in verdict ? null : wakeOf(r, wakeN, child, now);
    if (!wake && !("end" in verdict) && (await auto.escalateUnfinished(base, token, r)))
      out.push(w().leadRow(r.realm, r.room, r.invite, r.why ?? "unfinished_turn_stalled"));
    if (wake && seatLives(r)) {
      if (wakeN !== null) r.dormant = { ...r.dormant, cursor: wakeN };
      if (wake.child) childTold(r, wake.child);
    } else if (wake) {
      // OpenCode (#12835, #12845): while its server lives, its plugin carries the word — the
      // sleep stands; a server gone raises the same session anew (exec-continue.ts); a tree run
      // without exec keeps the word. A child case's word (#14776) goes the same way, and is told.
      if (!r.dsh && !r.bb) {
        if (!r.exec || (wakeN === null && !wake.child && !wake.unfinished && !wake.due)) continue;
        if (superseded(authDir, key, r, gone)) continue;
        // The entry of the call's own case, or none when a child case's word woke it: the call's
        // cursor then stands (#14776).
        const why = await oc(r, wakeN, passOn(sleep, r));
        if (why === "continued") auto.markContinuedAuto(r, sleep, wake, wakeN);
        // Told: the live server's plugin carries the word, the raised continuation goes to it.
        if (wake.child && (why === "continued" || why === "server_alive")) childTold(r, wake.child);
        if (why === "server_alive" && auto.deliverAliveWake(authDir, r, sleep, wake, wakeN)) {
          out.push(
            w().leadRow(r.realm, r.room, r.invite, `dormant_woken_${wakeName(wake)}, ${why}`),
          );
          continue;
        }
        if (why.startsWith("server_")) continue;
        out.push(w().leadRow(r.realm, r.room, r.invite, `dormant_woken_${wakeName(wake)}, ${why}`));
        continue;
      }
      // The reads above awaited: the row may have moved under them — another writer ended it,
      // re-armed it, or the caller left. Nothing launches and the cursor stands where it lay
      // (#10995 review 2).
      if (superseded(authDir, key, r, gone)) {
        out.push(w().leadRow(r.realm, r.room, r.invite, "dormant_wake_superseded"));
        continue;
      }
      if (!r.author) {
        try {
          const history = await readCaseHistory(base, token, r.room, Math.max(0, r.invite - 1));
          r.author =
            history.entries.find((e) => e.n === r.invite && e.kind === "invite")?.author ??
            undefined;
        } catch (e) {
          r.why = readErrorWhy(e);
          out.push(w().leadRow(r.realm, r.room, r.invite, r.why));
          continue;
        }
      }
      let claimed: string | null, ls: Launchers;
      try {
        ls = typeof cards === "function" ? await cards() : cards;
        claimed = await pairFor(base, token, r, Object.values(runs));
      } catch (e) {
        r.why = readErrorWhy(e);
        out.push(w().leadRow(r.realm, r.room, r.invite, r.why));
        continue;
      }
      if (superseded(authDir, key, r, gone)) {
        out.push(w().leadRow(r.realm, r.room, r.invite, "dormant_wake_superseded"));
        continue;
      }
      if (claimed) {
        r.state = "ended";
        r.why = claimed;
        out.push(w().leadRow(r.realm, r.room, r.invite, claimed));
        continue;
      }
      // The registry whole, as the raise has it: an earlier run's seat of the role that ended by
      // its own end is no person's revoke — an answer to the run's own ask wakes it (№6685 [34]).
      const roleWhy = await roleRefusal(base, token, { ...r }, Object.values(runs));
      if (superseded(authDir, key, r, gone)) {
        out.push(w().leadRow(r.realm, r.room, r.invite, "dormant_wake_superseded"));
        continue;
      }
      if (roleWhy) {
        // A transient read's refusal decides nothing (#14860): the row sleeps on, the next tact retries.
        r.why = roleWhy;
        if (!PASSING_READS.has(roleWhy)) r.state = "ended";
        out.push(w().leadRow(r.realm, r.room, r.invite, roleWhy));
        continue;
      }
      const resolved = resolveInvite({ ...r }, ls, runs);
      if ("code" in resolved) {
        r.why = resolved.code;
        if (resolved.code !== "limit_reached") r.state = "ended";
        out.push(w().leadRow(r.realm, r.room, r.invite, r.why));
        continue;
      }
      const offer = resolved.own.harnesses[r.harness];
      const spec = offer.dsh ?? offer.headless;
      if (!spec && !offer.bb) {
        r.state = "ended";
        r.why = "harness_not_offered";
        out.push(w().leadRow(r.realm, r.room, r.invite, r.why));
        continue;
      }
      const room = caseRealm(`№${r.room}`, r.realm);
      const cont = wakeBrief(wake, room, runBriefMode(r, authDir));
      const task = offer.bb && r.harness === "opencode" ? cont : homeLine(resolved.own, r) + cont;
      const pass = passOn(sleep, r, resolved.own, autoPermitted(authDir));
      // The park is let go only after bb took the word (graph @nks/nks-dev, node #14888): a bb
      // away keeps the sleep's socket and words — the same word goes again next tact — and the
      // returning session takes a live park over itself (reclaimPark).
      const told = offer.bb ? await wakeBb(authDir, pass, runs, key, offer.bb, task) : null;
      if (told === null) parkToContinuation(r, wake.seat);
      const why =
        told ?? (spec ? await launch(authDir, pass, runs, key, spec, task) : "harness_not_offered");
      if (told === "launched") parkToContinuation(r, wake.seat);
      // The cursor lands on the waking entry only when the continuation truly launched: a
      // refused one keeps the sleep, and the same word is tried again next tact (#10995).
      if (why === "launched") {
        r.dormant = auto.applyAutoWake(r.dormant ?? sleep, wake, wakeN);
        if (wake.child) childTold(r, wake.child);
        // A word woke it: the platform's idleness read before the word no longer stands.
        delete r.idle_due;
      }
      // A return the harness refused, or the third failed one of this word, ends the run (#12946).
      else wakeFailed(r, wakeN ?? 0, why);
      const word = `dormant_woken_${wakeName(wake)}, ${why}`;
      out.push(w().leadRow(r.realm, r.room, r.invite, word));
      continue;
    }
    if ("end" in verdict) {
      r.state = "ended";
      r.why = verdict.end;
      r.dormant = { ...r.dormant, cursor: verdict.cursor };
      out.push(w().leadRow(r.realm, r.room, r.invite, r.why));
      continue;
    }
    if (!("cursor" in verdict)) continue;
    // A live session on the seat works past the orchestrator (#14753): judged once it is gone.
    if (!caseLed(r) && (otherCases(r) || seatLives(r))) continue;
    if (
      !caseLed(r) &&
      verdict.cursor > (sleep.cursor ?? 0) &&
      pageConsumed(entries, verdict.cursor)
    ) {
      try {
        const share = await rejudgeDormantShare(authDir, base, token, key, r, gone);
        if (share !== "open") {
          if (share === "ended") out.push(w().leadRow(r.realm, r.room, r.invite, r.why ?? ""));
          continue;
        }
      } catch (e) {
        r.why = readErrorWhy(e);
        out.push(w().leadRow(r.realm, r.room, r.invite, `${r.why} (${(e as Error).message})`));
        continue;
      }
    }
    if (caseLed(r) || pageConsumed(entries, verdict.cursor))
      r.dormant = { ...r.dormant, cursor: verdict.cursor };
  }
  return out;
}
