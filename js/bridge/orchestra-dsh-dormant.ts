// The dormancy of a raised dsh run (graph @nks/nks-dev, node #10995): a clean exit — final
// completed, exit 0, a session in hand — with the call's case still open does not end the run.
// It sleeps: the tree and the dsh session stay, the slot frees, and the tact watches the case
// journal until a word wakes the continuation `dsh --session-id` (orchestra-dsh-run.ts) or the
// sleep ends — a closed case, a revoked seat, a stop order on the seat, the window. The seat's
// own stop at the exit is not touched: the sleep arms only where the run would end anyway. A
// headless harness's run sleeps and wakes the same way, by its own return to the session
// (`pi --session`, `claude --resume`; orchestra-headless-run.ts, #12904).
import { caseRealm } from "../delivery/case-label.ts";
import { ORCHESTRA } from "../delivery/index.ts";
import { devOracleCapabilities } from "../shared/dev-oracle.ts";
import { words } from "../shared/lang.ts";
import { narrowBriefMode } from "../shared/mediator-lifecycle.ts";
import { parkGone, parkToContinuation, seatWordsOf } from "./dshparkend.ts";
import { continueOpenCode } from "./exec-continue.ts";
import { archiveEndedBb, wakeBb } from "./orchestra-bb-proc.ts";
import { type CaseEntry, readCaseHistory, readCaseStatus } from "./orchestra-case-read.ts";
import { judgeShare, shareJudgment } from "./orchestra-case-share.ts";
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
import { roleRefusal } from "./orchestra-role.ts";
import { readRuns, type Run, runIdentity } from "./orchestra-runs.ts";
import { sessionSleepable } from "./orchestra-sleepable.ts";
import { wakeFailed } from "./orchestra-wake-fail.ts";
import { DORMANT_WINDOW_MS } from "./orchestra-window.ts";

export { dshSleepable } from "./orchestra-sleepable.ts";
const w = () => words(ORCHESTRA);
/** An exit end that is a stop order's (exec-exit.ts): our own exit stop ended the seat. */
const SEAT_GONE = new Set(["own_stop_expired"]);

/** A foreign stop's status word: an open order was merely ordered, a closed one has its outcome. */
const stopElsewhere = (state: string): string =>
  state === "issued" || state === "accepted" ? "stop_ordered_elsewhere" : `stop_${state}_elsewhere`;

/** A read refusal's row word: the holder says a 409 standing_required cannot come under
 * advance=false — its arrival is an api defect and is named as itself; everything else is a
 * plain transient (#10995 review 3). */
export const readErrorWhy = (e: unknown): string =>
  (e as Error).message === "api_defect_standing_required"
    ? "dormant_read_error:api_defect_standing_required"
    : "dormant_read_error";

/**
 * Arm the sleep on a run whose end was already decided: the case must still be open, and the
 * journal is read whole once — the cursor takes its last number, the wake keeps the seat ids
 * (the row's own and every earlier one), the invite entry's role uuid and the seat's own asks.
 * True — the row sleeps; false — the end stands as it was decided. A failed read decides
 * nothing: the row sleeps with the share pending and the tact reads again. A graph outside the daemon's present `boundary` is not read
 * at all: its call ends as it was decided.
 */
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
    // A transient refusal names neither open nor closed: only a definitive closed|abandoned,
    // or a confirmed read without an open share, may end the run — for an OpenCode run too,
    // whose exit stop waits on this answer (PR #999 review). The row sleeps on the invite floor with the error named, the tree
    // stays, the tact retries the read — and the window counts this sleep like any other.
    // The wake caches are left unset: the tact establishes them from the invite itself
    // before its first judgement (#10995 review 2).
    const exitFrom = !r.dsh && !r.bb && r.state !== "ended" ? r.state : undefined;
    r.state = "dormant";
    r.why = readErrorWhy(e);
    r.dormant = {
      since: new Date().toISOString(),
      cursor: Math.max(r.invite, r.dormant?.cursor ?? 0),
      seats,
      share_pending: true,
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
  // last joined is the agent's own farewell, and a leave does not end the standing (#4929) —
  // our stop after it may even answer stopped. No sleep either way; our own exit stop's left
  // is revoked, never leave, and never blocks (#10995 review 2).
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
      const share = shareJudgment(read.entries, seats, karta ?? r.dormant?.karta);
      // No seat of the run known: no line of it can be read — not «no line» (#12941).
      if (!share.open && !seats.length) judgeShare(r, "unknown", "the run's seat is not known");
      else judgeShare(r, share.open, share.why);
      if (!share.open) return false;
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

/**
 * One tact over the dormant rows (#10995): each case is read from its cursor after its status.
 * A waking word launches the continuation on the slept session — the cursor lands on the waking
 * entry; while the continuation lives, the journal is not read (the row is no longer dormant).
 * The launcher's slot taken or gone holds the cursor where it lay. A closed case, a revoked
 * seat, a passed window ends the sleep, and the ordinary tree cleanup takes the tree. A failed
 * read leaves the cursor standing and names itself in the row. A sleep this tact ended — any end
 * but a hand's (a person's stop, a revoked seat) — is «session not returnable» (#12741): its
 * seat's own revoke is due (orchestra-own-revoke.ts, #12941).
 */
export async function stepDormant(...args: Parameters<typeof stepSleeps>): Promise<string[]> {
  const sleeping = Object.values(args[3]).filter((r) => r.state === "dormant");
  const out = await stepSleeps(...args);
  for (const r of sleeping) markDue(r);
  await archiveEndedBb(args[3]);
  return out;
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
  oc: (r: Run, wake: number, pass: ReturnPass) => Promise<string> = continueOpenCode,
): Promise<string[]> {
  const out: string[] = [];
  for (const [key, r] of Object.entries(runs)) {
    if (r.state !== "dormant" || (!r.dsh && !r.bb && r.harness !== "opencode") || !r.dormant)
      continue;
    if (boundary && !boundary.includes(r.realm)) continue;
    if (gone?.gone) break;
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
      // No share is judged for a dsh run: a pending judgment only clears (#10995 v15).
      if (sleep.share_pending && caseLed(r)) {
        judgeShare(r, true, "retired only by the platform's composition signal");
        sleep = { ...sleep, share_pending: false };
        r.dormant = sleep;
      }
      if (sleep.share_pending) {
        const history = await readCaseHistory(base, token, r.room);
        const karta = history.entries.find((e) => e.n === r.invite)?.to_karta_node_id;
        const share = shareJudgment(history.entries, sleep.seats ?? [], karta ?? sleep.karta);
        judgeShare(r, share.open, share.why);
        if (!share.open) {
          r.why = "dormant_no_open_share";
          // An OpenCode run slept before its exit stop goes back to it: the confirmed read
          // permits the stop the failed one could not (PR #999 review).
          if (sleep.exit_from) {
            r.state = sleep.exit_from;
            delete r.dormant;
          } else r.state = "ended";
          out.push(w().leadRow(r.realm, r.room, r.invite, r.why));
          continue;
        }
        sleep = { ...sleep, share_pending: false };
        r.dormant = sleep;
      }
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
    const seatWords = seatWordsOf(r);
    if (!("end" in verdict) && (wakeN !== null || seatWords > 0)) {
      // OpenCode (#12835, #12845): while its server lives, its plugin carries the word — the
      // sleep stands; a server gone raises the same session anew (exec-continue.ts). A tree run
      // without exec keeps the word until the window.
      if (!r.dsh && !r.bb) {
        if (!r.exec || wakeN === null) continue;
        const latest = readRuns(authDir)[key];
        if (
          gone?.gone ||
          !latest ||
          latest.state !== "dormant" ||
          runIdentity(latest) !== runIdentity(r)
        )
          continue;
        const why = await oc(r, wakeN, passOn(sleep));
        if (why.startsWith("server_")) continue;
        out.push(w().leadRow(r.realm, r.room, r.invite, `dormant_woken_${wakeN}, ${why}`));
        continue;
      }
      // The reads above awaited: the row may have moved under them — another writer ended it,
      // re-armed it, or the caller left. Nothing launches and the cursor stands where it lay
      // (#10995 review 2).
      const latest = readRuns(authDir)[key];
      if (
        gone?.gone ||
        !latest ||
        latest.state !== "dormant" ||
        !!latest.foreign_stop ||
        !!r.foreign_stop ||
        runIdentity(latest) !== runIdentity(r)
      ) {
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
      const current = readRuns(authDir)[key];
      if (
        gone?.gone ||
        !current ||
        current.state !== "dormant" ||
        current.foreign_stop ||
        r.foreign_stop ||
        runIdentity(current) !== runIdentity(r)
      ) {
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
      const afterRole = readRuns(authDir)[key];
      if (
        gone?.gone ||
        !afterRole ||
        afterRole.state !== "dormant" ||
        afterRole.foreign_stop ||
        r.foreign_stop ||
        runIdentity(afterRole) !== runIdentity(r)
      ) {
        out.push(w().leadRow(r.realm, r.room, r.invite, "dormant_wake_superseded"));
        continue;
      }
      if (roleWhy) {
        r.state = "ended";
        r.why = roleWhy;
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
      const narrow = narrowBriefMode(devOracleCapabilities(r.worktree, authDir));
      const room = caseRealm(`№${r.room}`, r.realm);
      const cont =
        wakeN !== null
          ? w().dshContinue(room, wakeN, narrow)
          : w().dshContinueSeat(room, seatWords, narrow);
      const task = offer.bb && r.harness === "opencode" ? cont : homeLine(resolved.own, r) + cont;
      parkToContinuation(r, seatWords);
      const why = offer.bb
        ? await wakeBb(authDir, passOn(sleep), runs, key, offer.bb, task)
        : spec
          ? await launch(authDir, passOn(sleep), runs, key, spec, task)
          : "harness_not_offered";
      // The cursor lands on the waking entry only when the continuation truly launched: a
      // refused one keeps the sleep, and the same word is tried again next tact (#10995).
      if (why === "launched") {
        const { seat_words: _taken, ...rest } = r.dormant ?? sleep;
        r.dormant = wakeN !== null ? { ...rest, cursor: wakeN } : rest;
        // A word woke it: the platform's idleness read before the word no longer stands.
        delete r.idle_due;
      }
      // A return the harness refused, or the third failed one of this word, ends the run (#12946).
      else wakeFailed(r, wakeN ?? 0, why);
      const word = wakeN ?? `seat_${seatWords}`;
      out.push(w().leadRow(r.realm, r.room, r.invite, `dormant_woken_${word}, ${why}`));
      continue;
    }
    if ("end" in verdict) {
      r.state = "ended";
      r.why = verdict.end;
      r.dormant = { ...r.dormant, cursor: verdict.cursor };
      out.push(w().leadRow(r.realm, r.room, r.invite, r.why));
      continue;
    }
    if ("cursor" in verdict) r.dormant = { ...r.dormant, cursor: verdict.cursor };
  }
  return out;
}
