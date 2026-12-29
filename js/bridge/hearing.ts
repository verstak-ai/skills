// Whether another session listens on a seat (graph @nks/nks-dev, node #6706): a live local
// socket held by another session, or a listening row on the board; an unread board is "unknown".
// One answer for every path: the take=true advice, raw connect, mint and register, and
// the seat beside in the stand tool.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { HEARING, tool } from "../delivery/index.ts";
import { sameDir } from "../shared/canon.ts";
import { words } from "../shared/lang.ts";
import { sessionCwd } from "../shared/scope.ts";
import { standingsDirOf } from "../shared/standings.ts";
import { type Board, type BoardEntry, listens, nameOf, readBoard } from "./board.ts";
import { boardRead } from "./boardread.ts";
import { type AskedHearing, realmList, resolveAgainstLed } from "./call.ts";
import { harnessName } from "./client.ts";
import { CFG } from "./config.ts";
import { doubted, secondReading } from "./freeproof.ts";
import { ReturnLater } from "./gatestay.ts";
import {
  doors,
  holdsKey,
  holdsStanding,
  isParked,
  ledKey,
  localSocketPathOf,
  wasEvicted,
} from "./hold.ts";
import { canonHoldRecords } from "./holdcanon.ts";
import {
  type HoldRecord,
  holdRecordsNamed,
  keyOf,
  ownRecord,
  readHoldRecord,
  sessionOfBridge,
} from "./holdrecord.ts";
import { H } from "./holdstate.ts";
import { normKarta, normName } from "./names.ts";
import { canonicalRealm, sameRealm } from "./realms.ts";
import { localSocketAlive } from "./sweep.ts";
import { state } from "./transport.ts";
import { type JsonRpcMessage } from "./types.ts";

/** A live, proven socket can answer the watch without an upstream session (the ring may have lost the hello). */
export function liveHearing(): boolean {
  const s = state.standing;
  return !!s && H.proven && holdsKey(keyOf(s.realm, s.karta, s.name ?? "")) && !H.unheard;
}

/** A non-numeric role is a sentinel: the board prints roles as numbers. */
export const isSentinel = (karta: string): boolean => !/^\d+$/.test(karta);

/**
 * The call's role in board form: "agent" resolves to the role of the seat led in this
 * graph, else to the role this session held the name under.
 */
export function seatKarta(realm: unknown, karta: unknown, name = ""): string {
  const k = normKarta(karta);
  if (k !== "agent") return k;
  const r = String(realm ?? "").trim();
  const here = (x: string): boolean => x === r || sameRealm(r, x);
  const led = [state.standing, ...state.places].find((p) => p && here(p.realm));
  if (led) return String(led.karta);
  const me = sessionOfBridge();
  const rec =
    me && name ? holdRecordsNamed(name).find((x) => x.session === me && here(x.realm)) : null;
  return rec ? normKarta(rec.karta) : k;
}

/** Refusal for an "agent" the bridge could not resolve to a number. */
export const unresolvedAgent = (karta: string, what: string): string | null =>
  karta !== "agent" ? null : words(HEARING).unresolvedAgent(what);

/**
 * The seat's graph as @owner/slug before any connect or register (graph @nks/nks-dev,
 * decision #8200, inquiry #8677): a bare name reaches only the caller's own graph, so the
 * seat keeps one key in one form. "mind" and a name the graph list does not resolve go as given.
 */
export async function seatRealm(given: unknown): Promise<string> {
  const realm = typeof given === "string" ? given.trim() : "";
  if (!realm) return realm;
  await canonHoldRecords(); // an earlier build's record of rN or a bare slug — to @owner/slug first
  await resolveAgainstLed(realm); // graphs compare in one @owner/slug form (graph @nks/nks-dev, node #5838)
  return canonicalRealm(realm, realmList);
}

/** A board row is this seat: same name and role (a sentinel matches any role). */
export const ofSeat = (e: BoardEntry, karta: string, name: string): boolean =>
  (isSentinel(karta) || e.karta === karta) && nameOf(e.address) === name;

export function boardHearing(bd: Board | null, karta: string, name: string): AskedHearing {
  if (!bd?.recognized) return "unknown";
  const at = bd.entries.filter((e) => ofSeat(e, karta, name));
  if (at.some(listens)) return "other";
  const unread = bd.declared != null && bd.declared !== bd.entries.length;
  // A board not parsed whole (header count off, seat not among parsed rows) is "unknown", not
  // "free": neither the take=true advice nor a pass without take.
  return unread && (at.length === 0 || isSentinel(karta)) ? "unknown" : "free";
}

/** Seat keys of this graph and name under any role in the grant directory. */
function keysNamed(realm: string, name: string): string[] {
  const dir = standingsDirOf(CFG.authDir);
  try {
    return readdirSync(dir)
      .filter((f) => f.endsWith(".key"))
      .map((f) => readFileSync(join(dir, f), "utf8").trim())
      .filter((k) => {
        const m = /^.*?--(.+)--/.exec(k);
        return !!m && keyOf(realm, m[1], name) === k;
      });
  } catch {
    return [];
  }
}

/**
 * An unsigned record of this harness from this directory — its holder named no session
 * (a return from disk before the plugin's word, a record of an earlier build): for a named
 * session of the harness the seat is its own, not another live session's (graph
 * @nks/nks-dev, node #6702). A live bridge signs the record once its session is named
 * (resume.ts), and the plugin names it before the first tool call (opencode/keep.ts).
 */
export const unsignedHere = (rec: HoldRecord, cwd: string): boolean =>
  !rec.session &&
  !rec.left &&
  rec.client === harnessName() &&
  sameDir(rec.cwd, cwd) &&
  (!rec.conversation || ownRecord(rec));

/**
 * Who holds the seat's live local socket: this bridge, a former bridge of this session (its
 * record, or an unsigned record of this harness and `cwd` for a named session), another, or
 * none. A harness without session names counts only this bridge's socket as its own.
 */
export async function localHolder(
  key: string,
  cwd?: string,
): Promise<"self" | "session" | "other" | null> {
  if (!(await localSocketAlive(localSocketPathOf(key)))) return null;
  if (doors().some((d) => d.key === key && d.ownsSocket)) return "self";
  const me = sessionOfBridge();
  const rec = me ? readHoldRecord(key, true) : null;
  if (!rec) return "other";
  return rec.session === me || (cwd != null && unsignedHere(rec, cwd)) ? "session" : "other";
}

/** The seat's live local socket is held by another session's bridge, this session's former one, or none. */
async function heldLocally(
  realm: string,
  karta: string,
  name: string,
  cwd: string,
): Promise<"other" | "session" | null> {
  let own = false;
  for (const key of isSentinel(karta) ? keysNamed(realm, name) : [keyOf(realm, karta, name)]) {
    const h = await localHolder(key, cwd);
    if (h === "other") return "other";
    own ||= h === "session";
  }
  return own ? "session" : null;
}

/**
 * Who listens on the seat: another session, nobody, or the bridge does not know. Judged as
 * the stand tool does (separate.ts): the directory named by the call, else the standing's or
 * the session's; a former bridge of this session is its own though the board reads it
 * listening (graph @nks/nks-dev, node #6702). `call` — a call in hand waits: its board read is
 * not held at the gate past ~20 s, ReturnLater goes up to the call (gatestay.ts). `turns` — the
 * answer lets a connect turn the seat's socket: "free" only by two readings (freeproof.ts).
 */
export async function askedHearing(
  realm: string,
  karta: string,
  name: string,
  cwd: string = H.standCwd ?? sessionCwd(),
  call = false,
  turns = false,
): Promise<AskedHearing> {
  const local = await heldLocally(realm, karta, name, cwd);
  if (local === "other") return "other";
  if (local === "session") return "free";
  // A return: the gate (boardread.ts).
  const why = `hearing of ${name || "the seat"} not proven`;
  const read = async (): Promise<Board | null> => {
    const b = await boardRead(realm, karta, why, call).catch((e: unknown) => {
      if (e instanceof ReturnLater) throw e;
      return null;
    });
    return b && !b.isError ? readBoard(b) : null;
  };
  const bd = await read();
  const heard = boardHearing(bd, karta, name);
  const doubt = bd?.entries.some((e) => ofSeat(e, karta, name) && doubted(e));
  if (!turns || !bd || heard !== "free" || !doubt) return heard;
  const both = await secondReading(bd, name, read);
  // A session of this machine may have stood there during the pause: its socket says so first.
  const now = await heldLocally(realm, karta, name, cwd);
  if (now) return now === "other" ? "other" : "free";
  return boardHearing(both, karta, name);
}

/**
 * Refuses a raw connect, mint or register of a seat this bridge does not lead while
 * another session listens on it (or the bridge does not know).
 */
export async function rawSeatRefusal(msg: JsonRpcMessage): Promise<string | null> {
  if (msg?.method !== "tools/call" || msg.params?.name !== tool("channel")) return null;
  const a = msg.params.arguments ?? {};
  const action = String(a.action);
  if (!["connect", "mint", "register"].includes(action)) return null;
  const realm = typeof a.realm === "string" ? a.realm.trim() : "";
  const name = normName(a.name);
  // An unnamed role is as unknown as "agent".
  const karta = seatKarta(realm, normKarta(a.karta) || "agent", name);
  if (!realm) return null;
  const agent = unresolvedAgent(karta, action);
  if (agent) return agent;
  if (ledHere(realm, karta, name)) return null;
  // register turns no socket: whoever listens keeps listening.
  const hearing = await askedHearing(realm, karta, name, undefined, true, action !== "register");
  if (hearing === "free") return null;
  const seat = keyOf(realm, karta, name);
  const w = words(HEARING);
  const who = hearing === "other" ? w.otherListens(seat) : w.unknownListens(seat);
  return w.rawSeatRefusal(who, action);
}

/**
 * This bridge itself listens on the seat; an evicted or parked seat is not its own: a parked
 * seat may have been taken by another session meanwhile.
 */
export function ledHere(realm: string, karta: string, name: string): boolean {
  if (holdsStanding(realm, karta, name)) return true;
  return (
    ledKey() === keyOf(realm, karta, name) &&
    !H.unheard && // back on the same address without hello — another may have turned it
    !wasEvicted(realm, karta, name) &&
    !isParked(realm, karta, name)
  );
}
