// A hold record of a build before public addresses (graph @nks/nks-dev, nodes #15408, #15447): it
// names no binding, so nothing proves the holder's generation and its secret opens nothing here.
// It is the memory of WHOSE seat it was. By name the stand goes its ordinary way (stand.ts). The
// automatic ways — the plugin's return, a daemon change, a self-update — take the seat back by the
// same connect and register, only for the session the record is of and only while the board shows
// nobody listening: a living holder is never displaced. What the record names by the database's own
// ids (the launch's case, the satellite's caller, a case) is neither sent nor said (#8930): the
// launch's pair is learnt from hello (hold-binding.ts), the caller — from the board.
import { tool } from "../delivery/index.ts";
import { seatFields } from "../shared/public-address.ts";
import { registerBack } from "./besideback.ts";
import { type Board, type BoardEntry, listens, nameOf, readBoard } from "./board.ts";
import { boardRead } from "./boardread.ts";
import { callTool, short } from "./call.ts";
import { joinedCases, seedJoined } from "./caseexit.ts";
import { CFG } from "./config.ts";
import { ResumeRefusedError } from "./disk-resume.ts";
import { doubted, secondReading } from "./freeproof.ts";
import {
  awaitHello,
  holdsKey,
  localSocketPathOf,
  noteResuming,
  noteStandCwd,
  releaseStanding,
} from "./hold.ts";
import {
  dropHoldRecord,
  type HoldRecord,
  keyOf,
  noteSeatBase,
  noteStoodAt,
  readHoldRecord,
  restoreHoldRecord,
  sessionOfBridge,
  writeHoldRecord,
} from "./holdrecord.ts";
import { H } from "./holdstate.ts";
import { holdWords } from "./holdwords.ts";
import { normKarta } from "./names.ts";
import { adoptMark } from "./personmark.ts";
import { noteSatelliteOf, placeFields, satelliteParent } from "./placefields.ts";
import { restore } from "./provisional.ts";
import { type RegisterMove, seatOfPlace } from "./ratelimit.ts";
import { resumeWords } from "./resumewords.ts";
import { SATELLITE_TTL_S } from "./satellite.ts";
import { launchPairOf, rememberBasis } from "./spawned-for.ts";
import { standingLog } from "./store.ts";
import { log } from "./streams.ts";
import { localSocketAlive } from "./sweep.ts";
import { state } from "./transport.ts";

const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;

export const ofEarlierBuild = (rec: HoldRecord): boolean => !rec.binding;

const hostOf = (url: string): string => {
  try {
    return new URL(url).host;
  } catch {
    return "?";
  }
};

/** Whether the record proves its holder; one of another server is refused in words, nothing sent (#15408). */
export function provable(rec: HoldRecord): boolean {
  if (rec.server && rec.server !== CFG.serverUrl)
    throw new ResumeRefusedError(resumeWords.otherServer(rec.name, hostOf(rec.server)));
  return !ofEarlierBuild(rec);
}

/** The seat was stood for another launch than this session's; a pair without its number is told by
 * the invite, and by the session that stood on it (spawned-for.ts anotherLaunch). */
function forAnotherLaunch(rec: HoldRecord): boolean {
  const pair = launchPairOf(rec);
  if (!pair) return false;
  const me = sessionOfBridge();
  return rec.spawned_for ? rec.spawned_for.invite !== pair.invite : !me || rec.session !== me;
}

/** Word on earlier-build records without a session: returned by name, not by directory. */
export const legacyWord = (names: string[]): string =>
  names.map((n) => resumeWords.legacy(n)).join("; ");

/**
 * Earlier-build seats to offer back: not held by a live bridge of another session (#6594);
 * a call with a held name would give attribution without hearing.
 */
export async function freeLegacy(recs: HoldRecord[]): Promise<string[]> {
  const free: string[] = [];
  for (const r of recs) {
    const key = keyOf(r.realm, r.karta, r.name);
    if (!holdsKey(key) && (await localSocketAlive(localSocketPathOf(key)))) continue;
    free.push(r.name);
  }
  return free;
}

export type EarlierReturn =
  { back: { word: string; pending: number }; registered: string } | { not: string; live?: true };

/**
 * Take back the seat of an earlier build's record: `own` — the session's or its conversation's by
 * the return's own judgement (resume.ts). `not` — nothing was taken, and why.
 */
export async function returnEarlier(
  rec: HoldRecord,
  own: boolean,
  move: RegisterMove,
): Promise<EarlierReturn> {
  provable(rec); // another server's — refused
  const { realm, karta, name } = rec;
  const key = keyOf(realm, karta, name);
  const byStand = resumeWords.legacy(name);
  if (!own || forAnotherLaunch(rec)) return { not: byStand };
  // A satellite's caller may stand under any role: the whole graph's board names its number.
  let said = "";
  const read = async (): Promise<Board | null> => {
    const why = `return of ${key} by an earlier build's record`;
    const b = await boardRead(realm, CFG.satellite ? null : karta, why);
    said = b.text;
    const bd = readBoard(b);
    return b.isError || !bd.recognized ? null : bd;
  };
  const mine = (e: BoardEntry): boolean =>
    e.karta === normKarta(karta) && nameOf(e.address) === name;
  let bd = await read();
  if (bd?.entries.some((e) => mine(e) && doubted(e))) {
    bd = await secondReading(bd, key, read);
    // A bridge of this machine may have stood there during the pause: its socket says so first.
    if (!holdsKey(key) && (await localSocketAlive(localSocketPathOf(key))))
      return { not: resumeWords.liveBridge(key), live: true };
  }
  if (!bd) return { not: `${resumeWords.boardUnread(short(said))}; ${byStand}` };
  const { entries } = bd;
  const at = entries.filter(mine);
  if (at.some(listens)) return { not: resumeWords.liveBridge(key), live: true };
  // Not on the board: ended, or folded out of it — a new seat of that name is the agent's own move.
  if (at.length !== 1) return { not: resumeWords.stale(key) };
  if (move.stopped()) return { not: byStand };

  const prevCwd = rec.cwd ? noteStandCwd(rec.cwd) : null;
  if (rec.base) noteSeatBase(key, rec.base);
  adoptMark(rec);
  if (CFG.satellite) {
    const of = rec.satelliteParent?.address;
    noteSatelliteOf(of ?? "", entries.find((e) => of && e.address === of)?.id ?? null);
    dropHoldRecord(key); // the pause's record names the former address: the new hello is not its
  }
  const seat = { realm, karta: String(karta), name };
  const prev = { standing: state.standing, cwd: prevCwd };
  const c = await callTool(tool("channel"), {
    action: "connect",
    ...seat,
    ...placeFields(seat, false, "connect"),
    ...(CFG.satellite ? { ttl_seconds: SATELLITE_TTL_S } : {}),
  });
  if (c.isError || !holdsKey(key)) {
    if (CFG.satellite) writeHoldRecord(key, rec, true, rec.at);
    return { not: `${resumeWords.connectRefused(short(c.text))}; ${byStand}` };
  }
  restore(rec); // before hello and register: a bridge gone while they wait leaves a marked record
  noteStoodAt(key, rec.stoodAt ?? rec.at); // a return is no new stand: the seat keeps its era
  noteResuming(1);
  const hello = await awaitHello(4000).finally(() => noteResuming(-1));
  if (!hello || !holdsKey(key)) return unheard(key, rec, move, prev);
  const pending = Number(hello.pending) || 0;
  rememberBasis(seat, readHoldRecord(key, true)?.spawned_for);
  const registered = await registerBack(rec, move, seatOfPlace(seat, true));
  seedJoined(rec.cases?.filter((x) => !UUID.test(x.room)));
  if (CFG.satellite) keepSatellite(key, rec);
  log(`standing resumed from disk (${key}) by a new connect: an earlier build's record`);
  standingLog(`resumed ${key} by an earlier build's record: pending ${pending}`);
  return { back: { word: resumeWords.fromEarlier(pending), pending }, registered };
}

/**
 * The seat was connected and its socket says no hello: hearing is not proven, so nothing is held or
 * registered — the rule of the return from disk (resume.ts). The former record lies again as it lay,
 * its age included, and the next try takes the same way; one ended or taken by another meanwhile
 * has none.
 */
function unheard(
  key: string,
  rec: HoldRecord,
  move: RegisterMove,
  prev: { standing: typeof state.standing; cwd: string | null },
): EarlierReturn {
  const kept =
    !move.stopped() &&
    H.currentKey === key &&
    H.evictedKey !== key &&
    (CFG.satellite || readHoldRecord(key, true) !== null);
  releaseStanding(holdWords().resumeFailed(), false);
  state.standing = prev.standing;
  if (rec.cwd) noteStandCwd(prev.cwd);
  if (kept && CFG.satellite) writeHoldRecord(key, rec, true, rec.at);
  else if (kept) restoreHoldRecord(key, rec);
  log(
    `return of ${key} by an earlier build's record: no hello in time — ${kept ? "record kept as it was" : "no record left"}`,
  );
  return { not: kept ? resumeWords.noHello(key) : resumeWords.stale(key) };
}

/** A returned satellite's record, as its pause writes one (pauserecord.ts), at the new address. */
function keepSatellite(key: string, rec: HoldRecord): void {
  const { standingId: id, holderGen: holder_gen } = H.door ?? {};
  if (!H.currentUrl || !id || !holder_gen || !H.channelSeq) return;
  const { spawned_for: _p, conversation: _c, conversation_also: _a, ...kept } = rec;
  writeHoldRecord(
    key,
    {
      ...kept,
      url: H.currentUrl,
      statusUrl: H.currentStatusUrl,
      satelliteParent: satelliteParent(),
      cases: joinedCases(),
      binding: { ...seatFields(id), channel_seq: H.channelSeq, holder_gen },
    },
    true,
  );
}
