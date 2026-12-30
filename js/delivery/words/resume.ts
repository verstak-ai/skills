// Returning a seat (RESUME): from disk and by record, the plugin watchdog's hearing check,
// refusals; the core joins lists into a string.
import type { Lang } from "../lang.ts";
import { tool } from "../protocol.ts";
import { TAKE } from "./take.ts";

export interface ResumeWords {
  failed: () => string;
  returnedParked: (pending: number | null) => string;
  legacy: (n: string) => string;
  /** The record of a seat held on another server; host — its host (#15408). */
  otherServer: (n: string, host: string) => string;
  /** The connect of a return by an earlier build's record was refused. */
  connectRefused: (text: string) => string;
  /** A seat of an earlier build (a record without a binding, #15447) is taken anew under the same name. */
  fromEarlier: (pending: number) => string;
  noRecord: (key: string | undefined, cwd: string | undefined) => string;
  rejoin: () => string;
  foreignDir: (foreign: string) => string;
  neighbourKey: (keys: string) => string;
  left: (left: string) => string;
  /**
   * Satellite: the seat by key is older than another seat's record of the same session in the same role and graph —
   * the key is not taken; stale — the name of the seat by key, fresher — the name of the fresher seat.
   */
  staleKey: (stale: string, fresher: string) => string;
  alreadyHolding: () => string;
  byRecord: () => string;
  otherSeat: (key: string, led: string) => string;
  liveBridge: (key: string) => string;
  /** A neighbour: another live process of the conversation holds its seat, this one joined it (#14878). */
  joined: (name: string) => string;
  /** A former bridge of this session holds the socket, but takeover failed. */
  ownNotTaken: (key: string, why: string) => string;
  noHello: (key: string) => string;
  stale: (key: string) => string;
  registerRefused: (text: string) => string;
  /** The return's register waited out the source's 429 rate_limited; seconds — how long it waited. */
  registerWaited: (seconds: number) => string;
  othersInDir: (others: string) => string;
  notYours: () => string;
  nothingToReturn: (skipped: string) => string;
  noKeyNoCwd: () => string;
  noSeatNoKeyNoCwd: () => string;
  leftByWord: (key: string) => string;
  watchdogReason: () => string;
  boardUnread: (text: string) => string;
  noSeatOnBoard: () => string;
  listening: () => string;
  gaveUp: (key: string, limit: number) => string;
  deafBoard: () => string;
  reopened: (pending: number | null) => string;
  busyRestored: (kept: string) => string;
  busyNotRestored: (body: string) => string;
  busyForeign: () => string;
  fromDisk: (pending: number, busy: string) => string;
  /** An OpenCode ACP run without a bb thread, before its first turn: it takes no seat. */
  seatless: () => string;
}

const via = tool("stand");

export const RESUME: Readonly<Record<Lang, ResumeWords>> = {
  en: {
    failed: () => "the return to the seat failed",
    returnedParked: (pending) =>
      pending === null
        ? "the return to the seat the bridge had left; hello did not come in 4 s"
        : `the return to the seat the bridge had left (frames waiting — ${pending})`,
    legacy: (n) =>
      `there is a seat of an earlier build without a session: ${n} — to bring it back: ${via}(name="${n}")`,
    otherServer: (n, host) =>
      `Refused (bridge): the seat ${n} is recorded for another server (${host}), this bridge is not connected to it — nothing was sent. ` +
      `To bring that seat back — connect the bridge to ${host}; to stand here — ${via} with another name, or with take=true if it must be this one.`,
    connectRefused: (text) => `connect refused — ${text}`,
    fromEarlier: (pending) =>
      `the seat is back by an earlier build's record: taken anew under the same name, its queue and cases with it (frames waiting — ${pending})`,
    noRecord: (key, cwd) =>
      `there is no own hold record ${key ? `with the key ${key}` : `for the directory ${cwd ?? "?"}`}`,
    rejoin: () =>
      `the seat may have expired and left its cases — after ${via}, join again the cases that wait for you: ${tool("case")}(action="join", room="#N")`,
    foreignDir: (foreign) =>
      `the directory holds records of seats this session never stood on (${foreign}); not taken by directory alone — ${via} takes the seat`,
    neighbourKey: (keys) =>
      `another session stood on the seat ${keys} — a return does not take a neighbour's seat; ${via} will take your own`,
    left: (left) =>
      `released by the holder (leave): ${left} — no return by itself; to bring it back: ${via} with the same name`,
    staleKey: (stale, fresher) =>
      `the seat ${stale} is not returned: the session has a fresher one in this role, ${fresher}; take it: ${via}(name="${fresher}"), or the former: ${via}(name="${stale}")`,
    alreadyHolding: () => "the bridge already holds this seat",
    byRecord: () => "return by record",
    otherSeat: (key, led) => `${key}: the bridge leads another seat ${led}`,
    liveBridge: (key) => `${key}: held by a live bridge`,
    joined: (name) =>
      `Another live process of this conversation holds the seat ${name}: your writes are signed by it, the frames and the busy line are the holder's. When that one ends, the seat passes here by itself; take no other seat.`,
    ownNotTaken: (key, why) =>
      `${key}: a former bridge of this session holds it, taking it failed — ${why}`,
    noHello: (key) =>
      `${key}: hello did not come — the record is intact, the watchdog will repeat the return; if you do not wait — ${via}`,
    stale: (key) => `${key}: the record went stale — ${via} will take the seat`,
    registerRefused: (text) => `register refused — ${text}`,
    registerWaited: (seconds) =>
      `register waited out the source's rate limit (${seconds} s) and stood`,
    othersInDir: (others) => `the same directory holds records of other seats too: ${others}`,
    notYours: () =>
      `the seat is not yours — ${tool("channel")}(action="leave") will release it, the channel stays intact`,
    nothingToReturn: (skipped) => `nothing to return — ${skipped}`,
    noKeyNoCwd: () => "neither key nor cwd was passed",
    noSeatNoKeyNoCwd: () => "no seat, and neither key nor cwd was passed",
    leftByWord: (key) =>
      `the seat ${key} was released by the holder's word (leave) — the watchdog does not raise it; to bring it back: ${via} with the same name`,
    watchdogReason: () => "the hearing watchdog",
    boardUnread: (text) => `the board could not be read — ${text}`,
    noSeatOnBoard: () => "the own seat is not on the board",
    listening: () => "listening",
    gaveUp: (key, limit) =>
      `Verstak: after ${limit} socket reopenings the board still reads the seat ${key} as not listening — I stop reopening; check the board and the server. ` +
      `To restore hearing — ${via} with the same name (stands beside, leaves another session's seat alone); take=true: ${TAKE.en.rule()}.`,
    deafBoard: () => "the board does not read it as listening",
    reopened: (pending) =>
      pending === null
        ? "the socket is reopened, hello did not come in 4 s"
        : `the socket is reopened: frames waiting — ${pending}`,
    busyRestored: (kept) => `; busy line restored: ${kept}`,
    busyNotRestored: (body) => `; busy line not restored: ${body}`,
    busyForeign: () => "; the former busy line is not restored — say your own",
    fromDisk: (pending, busy) =>
      `the seat returned from disk after the bridge restarted — the socket reopened at the same address (frames waiting — ${pending})${busy}`,
    seatless: () =>
      "an ACP run without a bb thread has made no turn yet — no seat is returned until its first turn",
  },
};
