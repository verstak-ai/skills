// Seat return from disk (graph @nks/nks-dev, nodes #5061, #5140, #6017): a restarted
// bridge takes its seat by the hold record instead of rotating it with connect.
// Doors: by name (stand.ts calls resumeFromDisk); by key or session directory (the
// plugin's `resume` request, which may name the harness session); the plugin's `check` request is the hearing watchdog.
// A bridge leading another seat never takes a foreign record: it would kill the led one.
import { envName, LOGGERS, method } from "../delivery/index.ts";
import { envOf, scoped, sessionCwd } from "../shared/scope.ts";
import { besideBack, registerRecord } from "./besideback.ts";
import { listens, nameOf, readBoard, undelivered } from "./board.ts";
import { boardRead } from "./boardread.ts";
import { short } from "./call.ts";
import { CFG } from "./config.ts";
import { joinNeighbourOnReplay } from "./conversationjoin.ts";
import { reclaimPark } from "./dshpark.ts";
import { liveHearing, localHolder } from "./hearing.ts";
import {
  awaitHello,
  holdsKey,
  holdStanding,
  isParked,
  ledKey,
  localSocketPathOf,
  noteResuming,
  noteStandCwd,
  parkStanding,
  releaseStanding,
  rememberStatus,
  resumeStanding,
} from "./hold.ts";
import { canonHoldRecords } from "./holdcanon.ts";
import { signHeldRecord } from "./holdkeep.ts";
import {
  type HoldRecord,
  keyOf,
  noteHarnessSession,
  noteSeatBase,
  noteStoodAt,
  ownRecord,
  readHoldRecord,
  restoreHoldRecord,
  sessionOfBridge,
} from "./holdrecord.ts";
import { stoppedSince, stopsNow, withSpoolHeld } from "./holdstate.ts";
import { holdWords } from "./holdwords.ts";
import { returnToStanding } from "./leave.ts";
import { THIN_RESUME_ID } from "./lostplaces.ts";
import { adoptMark } from "./personmark.ts";
import { restoreSatelliteParent } from "./placefields.ts";
import { type RegisterMove, registerMove } from "./ratelimit.ts";
import { learnRealm } from "./realms.ts";
import { MAIN_SEAT } from "./registergate.ts";
import { recordsFor, type ResumeSelector } from "./resumepick.ts";
import { resumeWords } from "./resumewords.ts";
import { seatProof } from "./seatproof.ts";
import { neighbourHolds } from "./sessionlive.ts";
import { skillCatchupNotice } from "./skillcatchup.ts";
import { anotherLaunch } from "./spawned-for.ts";
import { S } from "./stagecount.ts";
import { publishStatus } from "./status.ts";
import { standingLog } from "./store.ts";
import { emit, log } from "./streams.ts";
import { afterResume } from "./suspend.ts";
import { localSocketAlive } from "./sweep.ts";
import { state } from "./transport.ts";
import { type JsonRpcMessage } from "./types.ts";

/** A return found no record of the named seat (expired): the next stand says so (#6649). */
const RJ = scoped(() => ({ lapsed: false }));
export function takeLapsed(): boolean {
  const was = RJ.lapsed;
  return ((RJ.lapsed = false), was);
}

/** The record's busy line — back if the same session said it; otherwise erased (#6017). */
async function busyBack(rec: HoldRecord): Promise<string> {
  if (!rec.status) return "";
  if (!ownRecord(rec)) return (rememberStatus(""), resumeWords.busyForeign());
  const st = await publishStatus(rec.status);
  const kept = st.doing ?? rec.status; // the line from the answer, not from the record
  return st.ok ? resumeWords.busyRestored(kept) : resumeWords.busyNotRestored(short(st.body));
}

/**
 * Return from disk the seat a former bridge of this directory held (#5061), only when its local
 * socket is dead and no other seat is led; hearing is proven by a fresh hello. The busy line
 * returns only to the session that said it (#6017). null — nothing to return.
 */
export async function resumeFromDisk(
  realm: string,
  karta: string | number,
  name: string,
): Promise<{ word: string; pending: number } | null> {
  const key = keyOf(realm, karta, name);
  const rec = readHoldRecord(key);
  if (!rec) return null;
  if (!rec.binding || rec.server !== CFG.serverUrl) throw new Error("unconfirmed_channel_transfer");
  if (holdsKey(key)) return null;
  if (anotherLaunch(key, rec, { realm, karta }, sessionOfBridge())) return null;
  const led = ledKey();
  if (led && led !== key) return null;
  if (await localSocketAlive(localSocketPathOf(key))) return null;
  if (rec.binding.realm && rec.realm.startsWith("@")) learnRealm(rec.binding.realm, rec.realm);
  adoptMark(rec);
  const prev = state.standing;
  state.standing = { realm, karta, name };
  const prevCwd = rec.cwd ? noteStandCwd(rec.cwd) : null;
  if (rec.base) noteSeatBase(key, rec.base); // the new holder's record no longer carries it after an eviction
  noteStoodAt(key, rec.stoodAt ?? rec.at); // a return is no new stand: the seat keeps its era (an earlier build's record: its take or pause moment)
  noteResuming(1);
  try {
    reclaimPark(key);
    holdStanding(rec.url, rec.statusUrl);
    const hello = await awaitHello(4000);
    if (hello && holdsKey(key)) {
      const pending = Number(hello.pending) || 0;
      const busy = await busyBack(rec);
      log(`standing resumed from disk (${key}), pending ${pending}`);
      standingLog(`resumed-from-disk ${key}: pending ${pending}`);
      return { word: resumeWords.fromDisk(pending, busy), pending };
    }
  } finally {
    noteResuming(-1);
  }
  // A dead token already erased the record; a missed hello keeps it for the watchdog.
  // holdStanding rewrote it with a fresh `at`, so the old one is restored below: else every
  // failed attempt would extend its life indefinitely.
  const onDisk = readHoldRecord(key);
  const kept = onDisk !== null;
  log(
    kept
      ? `hold record for ${key}: no hello in time — record kept as it was, the place is not taken`
      : `hold record for ${key} is stale — dropped, the place is taken anew`,
  );
  releaseStanding(holdWords().resumeFailed());
  // A different url on disk means another path took the seat meanwhile: keep its record.
  if (onDisk?.url === rec.url) restoreHoldRecord(key, rec);
  state.standing = prev;
  if (rec.cwd) noteStandCwd(prevCwd); // else the next bare connect writes a foreign directory into another seat's record
  return null;
}

/** Register the returned seat, then the seats beside it (#7602); "" — stopped, resumeBy says it. */
async function registerBack(rec: HoldRecord, move: RegisterMove): Promise<string> {
  const { r, waitS } = await registerRecord(rec, move, MAIN_SEAT);
  if (!r || r.isError) return r ? resumeWords.registerRefused(short(r.text)) : "";
  await besideBack(rec.url, rec, move); // the seats beside are the same move (#7439, #11030)
  return waitS > 0 ? `register, ${resumeWords.registerWaited(waitS)}` : "register";
}

/**
 * Take the own seat the same way as the stand tool by its name (standwire.ts passes it
 * here so imports do not close a loop): returns the answer's first line.
 */
type TakeOwn = (rec: HoldRecord, cwd: string | undefined) => Promise<string>;
const T: { takeOwn: TakeOwn | null } = { takeOwn: null };
export function wireTakeOwn(fn: TakeOwn): void {
  T.takeOwn = fn;
}

/** Word on earlier-build records without a session: returned by name, not by directory. */
export const legacyWord = (names: string[]): string =>
  names.map((n) => resumeWords.legacy(n)).join("; ");

/**
 * Earlier-build seats to offer back: not held by a live bridge of another session (#6594);
 * a call with a held name would give attribution without hearing.
 */
async function freeLegacy(recs: HoldRecord[]): Promise<string[]> {
  const free: string[] = [];
  for (const r of recs) {
    const key = keyOf(r.realm, r.karta, r.name);
    if (!holdsKey(key) && (await localSocketAlive(localSocketPathOf(key)))) continue;
    free.push(r.name);
  }
  return free;
}

export interface ResumeOutcome {
  resumed: boolean;
  key?: string;
  pending?: number;
  word: string;
  /** The seat is proven own (this session stood on it, the bridge holds or leads it): no not-yours word. */
  own?: boolean;
  /** Other hold records of the same directory (keys) (graph @nks/nks-dev, node #5366). */
  others?: string[];
  /** Earlier-build seat names without a session in the directory: named, not returned. */
  legacy?: string[];
  /** Own seats whose socket a live bridge of another session holds: not taken (#6626). */
  elsewhere?: string[];
  /** Keyed seats not taken: older than the session's other record (case №954); names. */
  refused?: string[];
  /** The seat was taken off by its owner (#7439): no return, the word is the stop word. */
  stopped?: true;
}

/** The return met the owner's 4001 since `before` (stophold.ts): the stop outcome, no other move; otherwise null. */
function stoppedOutcome(before: number, key: string): ResumeOutcome | null {
  const word = stoppedSince(before, key);
  return word ? { resumed: false, key, stopped: true, word } : null;
}

/** Back to the parked seat: a new socket, hello is the proof. */
async function backToParked(key: string, how: string): Promise<ResumeOutcome> {
  const before = stopsNow();
  if (!returnToStanding(how)) return { resumed: false, key, word: resumeWords.failed() };
  const hello = await awaitHello(4000);
  const stop = stoppedOutcome(before, key);
  if (stop) return stop;
  return {
    resumed: true,
    key,
    pending: Number(hello?.pending) || 0,
    word: resumeWords.returnedParked(hello ? Number(hello.pending) || 0 : null),
    own: true,
  };
}

/** Return a seat by key or session directory: own record → socket, register, busy line back. */
export async function resumeBy(
  sel: ResumeSelector,
  register = true,
  takeOwn = false,
  joinNeighbour = false,
): Promise<ResumeOutcome> {
  // The move begins here, before any disk read or wait: a seat ended since then is not registered (#7439).
  const move = registerMove("returns", undefined, true); // a re-registration: the return gate
  await canonHoldRecords(); // an earlier build's record of rN or a bare slug returns as @owner/slug (#8677)
  const { own: recs, sameDir, legacy: legacyRecs, left, neighbour, stale } = recordsFor(sel);
  // A keyed seat older than the session's other record: a journal line and the outcome (refused),
  // no word into the session — a child's return is silent, its end is said to the parent (#6628).
  const staleWords = stale.map((x) => resumeWords.staleKey(x.name, x.fresher));
  for (const w of staleWords) log(`resume: ${w}`);
  const refused = stale.length ? { refused: stale.map((x) => x.name) } : {};
  if (!recs.length) {
    const legacy = await freeLegacy(legacyRecs);
    const said = [resumeWords.noRecord(sel.key, sel.cwd)];
    if (neighbour.length) said.push(resumeWords.neighbourKey(neighbour.join(", ")));
    else if (sel.key) {
      // A named key with no record: it expired (#6649).
      said.push(resumeWords.rejoin());
      RJ.lapsed = true;
    }
    const foreign = sameDir.filter((k) => !left.includes(k));
    if (foreign.length) said.push(resumeWords.foreignDir(foreign.join(", ")));
    if (left.length) said.push(resumeWords.left(left.join(", ")));
    if (legacy.length) said.push(legacyWord(legacy));
    return {
      resumed: false,
      word: said.join(" — "),
      ...(legacy.length ? { legacy } : {}),
    };
  }
  const led = ledKey();
  const skipped: string[] = [];
  const elsewhere: string[] = [];
  for (const rec of recs) {
    const key = keyOf(rec.realm, rec.karta, rec.name);
    const before = stopsNow();
    if (holdsKey(key))
      return { resumed: true, key, pending: 0, word: resumeWords.alreadyHolding(), own: true };
    if (isParked(rec.realm, rec.karta, rec.name)) return backToParked(key, resumeWords.byRecord());
    if (led && led !== key) {
      skipped.push(resumeWords.otherSeat(key, led));
      continue;
    }
    // Whose live socket — the stand tool's judgement (hearing.ts): a former bridge of this
    // same session means the seat is the session's, taken the stand-tool way without take
    // (#6702). Directory as in stand: the named one, else the session's, not the record's.
    const holder = await localHolder(key, sel.cwd ?? sessionCwd());
    if (holder && joinNeighbour && !CFG.satellite && register && neighbourHolds(key)) {
      const joined = await joinNeighbourOnReplay(rec, key);
      if ("resumed" in joined) return joined;
      skipped.push(resumeWords.ownNotTaken(key, short(joined.error)));
      continue;
    }
    const former = holder === "session" && !neighbourHolds(key);
    if (former && takeOwn && !CFG.satellite && T.takeOwn) {
      const said = await T.takeOwn(rec, sel.cwd);
      const stop = stoppedOutcome(before, key);
      if (stop) return stop;
      const now = ledKey();
      if (now && holdsKey(now)) {
        const hello = await awaitHello(4000);
        // Stood beside (name.N): the stand word names the seat itself; the record's line is not its.
        const busy = now === key ? await busyBack(rec) : "";
        return {
          resumed: true,
          key: now,
          pending: Number(hello?.pending) || 0,
          word: busy ? said.replace(/\.$/, "") + busy : said,
          own: true,
        };
      }
      skipped.push(resumeWords.ownNotTaken(key, short(said)));
      continue;
    }
    if (holder) {
      skipped.push(resumeWords.liveBridge(key));
      elsewhere.push(key);
      continue;
    }
    // Own proven before the return: this session or its conversation stood on the record, or the
    // bridge leads the seat and no other named session stood on it.
    const proven = ownRecord(rec) || (key === led && !rec.session);
    // The handover spool waits until the seats beside are back with this one (#7602).
    const { back, registered } = await withSpoolHeld(async () => {
      const b = await resumeFromDisk(rec.realm, rec.karta, rec.name);
      if (b) restoreSatelliteParent(rec.satelliteParent); // before the first register (#15127)
      return { back: b, registered: b && register ? await registerBack(rec, move) : null };
    });
    // The return met the owner's 4001 — before the hello or during register's 429 wait: no return.
    const stop = stoppedOutcome(before, key);
    if (stop) return stop;
    if (!back) {
      const kept = readHoldRecord(key);
      skipped.push(kept ? resumeWords.noHello(key) : resumeWords.stale(key));
      if (!kept) {
        skipped.push(resumeWords.rejoin()); // a stale record: the seat is dead at the platform (#6649)
        RJ.lapsed = true;
      }
      continue;
    }
    const lines = [back.word, ...(registered ? [registered] : [])];
    // Records the loop above found stale are already erased: not named.
    const others = [
      ...new Set([...recs.map((r) => keyOf(r.realm, r.karta, r.name)), ...sameDir]),
    ].filter((k) => k !== key && readHoldRecord(k) !== null);
    if (others.length) lines.push(resumeWords.othersInDir(others.join(", ")));
    // Not proven own — leave, not revoke: the platform refuses to revoke the seat that founded the channel.
    if (!proven) lines.push(resumeWords.notYours());
    lines.push(...staleWords);
    return {
      resumed: true,
      key,
      pending: back.pending,
      word: lines.join("; "),
      others,
      own: proven,
    };
  }
  return {
    resumed: false,
    word: resumeWords.nothingToReturn([...staleWords, ...skipped].join("; ")),
    ...refused,
    ...(elsewhere.length ? { elsewhere } : {}),
  };
}

/** Bridge start: a socket from the environment without connect — a debug path. */
export function holdFromEnv(): void {
  const url = envOf(envName("CHANNEL_SOCKET"))?.trim();
  if (url) holdStanding(url, envOf(envName("CHANNEL_STATUS"))?.trim() || null);
}

const reply = async (msg: JsonRpcMessage, result: unknown): Promise<JsonRpcMessage> => {
  const r = result as { resumed?: boolean; holding?: boolean; word?: string } | null;
  const notice = r?.resumed ? await skillCatchupNotice() : null;
  return {
    jsonrpc: "2.0",
    id: msg.id,
    result:
      r && (r.resumed || r.holding)
        ? {
            ...r,
            ...seatProof(ledKey()),
            ...(notice ? { word: `${notice}\n${r.word ?? ""}` } : {}),
          }
        : result,
  };
};

const str = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : undefined);
const selectorOf = (msg: JsonRpcMessage): ResumeSelector => ({
  key: str(msg.params?.key),
  cwd: str(msg.params?.cwd),
  session: str(msg.params?.session),
});

/** The plugin request's selector; the named session is this bridge's, its hold records carry it. */
function selectorFrom(msg: JsonRpcMessage): ResumeSelector {
  const sel = selectorOf(msg);
  noteHarnessSession(sel.session);
  signHeldRecord();
  return sel;
}

export const isResumeCall = (msg: JsonRpcMessage): boolean => msg?.method === method("resume");
export const isCheckCall = (msg: JsonRpcMessage): boolean => msg?.method === method("check");

/**
 * The plugin's `resume {key?, cwd?, session?}` request: return the own seat from disk.
 * A seat at a live former bridge of the own session is taken only by the plugin's return,
 * not by the thin bridge's after a daemon change (lostplaces.ts).
 */
export async function runResume(msg: JsonRpcMessage): Promise<JsonRpcMessage> {
  const sel = selectorFrom(msg);
  // OpenCode skips stage/start for an unbound folder, but still tries to resume (#15358).
  if (sel.session && sel.cwd) S.folder = sel.cwd;
  if (!sel.key && !sel.cwd) return reply(msg, { resumed: false, word: resumeWords.noKeyNoCwd() });
  const replay = typeof msg.id === "string" && msg.id.startsWith(THIN_RESUME_ID);
  const r = await resumeBy(sel, true, !replay, replay);
  if (r.resumed) afterResume(r.key); // a satellite after a pause takes the run's cases (suspend.ts)
  return reply(msg, r);
}

/**
 * The plugin's `check {key?, cwd?}` watchdog: held — read the board, deaf — reopen
 * the socket; parked — back; not led — return by record.
 */
export async function runCheck(msg: JsonRpcMessage): Promise<JsonRpcMessage> {
  const sel = selectorFrom(msg);
  const s = state.standing;
  const key = s ? keyOf(s.realm, s.karta, s.name ?? "") : null;
  if (!s || !key || !holdsKey(key)) {
    if (s && key && isParked(s.realm, s.karta, s.name ?? "")) {
      // Left by word: the watchdog does not raise the seat (#6017).
      if (readHoldRecord(key)?.left)
        return reply(msg, {
          holding: false,
          resumed: false,
          key,
          word: resumeWords.leftByWord(key),
        });
      const r = await backToParked(key, resumeWords.watchdogReason());
      return reply(msg, { holding: r.resumed, ...r });
    }
    if (!sel.key && !sel.cwd)
      return reply(msg, {
        holding: false,
        resumed: false,
        word: resumeWords.noSeatNoKeyNoCwd(),
      });
    const r = await resumeBy(sel);
    return reply(msg, { holding: r.resumed, ...r });
  }
  if (liveHearing()) {
    D.reopens = 0;
    return reply(msg, { holding: true, key, listening: true, word: resumeWords.listening() });
  }
  const board = await boardRead(s.realm, s.karta, `watchdog check, ${key} not heard live`); // a return: the gate
  if (board.isError)
    return reply(msg, { holding: true, key, word: resumeWords.boardUnread(short(board.text)) });
  const mine = readBoard(board).entries.find(
    (e) => e.karta === String(s.karta) && nameOf(e.address) === (s.name ?? ""),
  );
  if (!mine) return reply(msg, { holding: true, key, word: resumeWords.noSeatOnBoard() });
  const pending = undelivered(mine);
  const listening = listens(mine);
  if (listening) {
    D.reopens = 0;
    return reply(msg, { holding: true, key, listening, pending, word: resumeWords.listening() });
  }
  // The undelivered count is only a word in the answer; the hearing flag decides.
  // The board reads the seat deaf: reopen at the same address, at most REOPEN_LIMIT
  // times in a row, then say it aloud instead of tearing a live socket forever.
  if (D.reopens >= REOPEN_LIMIT) {
    const text = resumeWords.gaveUp(key, REOPEN_LIMIT);
    if (!D.said) {
      D.said = true;
      standingLog(`reopen ${key}: gave up after ${REOPEN_LIMIT} — board still reads deaf`);
      emit({
        jsonrpc: "2.0",
        method: "notifications/message",
        params: { level: "warning", logger: LOGGERS.channel, data: { kind: "lost", text } },
      });
    }
    return reply(msg, {
      holding: true,
      key,
      listening,
      pending,
      reopened: false,
      stuck: true,
      word: text,
    });
  }
  D.reopens++;
  standingLog(`reopen ${key}: board reads deaf${pending ? ` with ${pending} pending` : ""}`);
  const before = stopsNow();
  parkStanding(resumeWords.deafBoard());
  resumeStanding();
  const hello = await awaitHello(4000);
  const stop = stoppedOutcome(before, key); // the reopening met the owner's 4001
  if (stop) return reply(msg, { holding: false, ...stop });
  return reply(msg, {
    holding: true,
    key,
    listening,
    pending,
    reopened: !!hello,
    word: resumeWords.reopened(hello ? Number(hello.pending) || 0 : null),
  });
}

/** Reopenings in a row while the board reads the seat deaf. */
const D = scoped(() => ({ reopens: 0, said: false }));
const REOPEN_LIMIT = 2;
