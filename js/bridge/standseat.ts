// The stand call's seat (stand.ts): the name by the board, whose it is, and the return from disk.
// Chosen by one reading of the board; before a connect that could turn a live holder's socket —
// by two (freeproof.ts, graph @nks/nks-dev, node #15607), and the choice is made again by both.
import { tool } from "../delivery/index.ts";
import { type Board, type BoardEntry, listens, readBoard } from "./board.ts";
import { type AskedHearing, callTool, short } from "./call.ts";
import { doubted, secondReading } from "./freeproof.ts";
import { boardHearing, ledHere, ofSeat } from "./hearing.ts";
import { holdsStanding, isParked } from "./hold.ts";
import { keyOf, noteSeatBase } from "./holdrecord.ts";
import { stoppedSince } from "./holdstate.ts";
import { resumeFromDiskOrRefusal } from "./resume.ts";
import { type Resumed, seatFor, theirsByRecord } from "./separate.ts";
import { sw } from "./standwords.ts";

export interface SeatAsk {
  realm: string;
  karta: string;
  /** The seat the call names or derives; `base` — the one the choice starts from, "" for a satellite. */
  name: string;
  base: string;
  root: string;
  /** take=true of the call itself. */
  taking: boolean;
  /** The seat joins the held channel by register: no connect. */
  beside: boolean;
  satellite: boolean;
  cwd: string;
  /** Stops counted when the call began. */
  stopsBefore: number;
}

export interface ChosenSeat {
  name: string;
  /** The board the choice rests on: the second reading when there was one. */
  entries: BoardEntry[];
  mine: BoardEntry | undefined;
  note: string | null;
  /** A former bridge of this session holds the name — ours, taken back. */
  ownSession: boolean;
  take: boolean;
  /** Own seat whose socket the bridge is reopening itself: the board still reads it listening — it is us. */
  reopening: boolean;
  listensElsewhere: boolean;
  fresh: boolean;
  resumed: Resumed | { refusal: string } | null;
}

/** The choice by the board `bd`; another session's seat — beside on name.N with hearing (#6706). */
async function choose(ask: SeatAsk, bd: Board): Promise<ChosenSeat | { refusal: string }> {
  const { realm, karta, base, root, beside, cwd } = ask;
  const { entries } = bd;
  let { name } = ask;
  let ownSession = false;
  let note: string | null = null;
  let byRecord: Resumed | null = null; // own seat returned by the hold record (seatFor)
  // A seat of another graph stands by register, which takes no hearing: the seat is chosen the same way.
  if (base && (!ask.taking || beside) && name === base) {
    const hearing = (n: string): AskedHearing => boardHearing(bd, karta, n);
    const seat = await seatFor(realm, karta, base, hearing, beside, cwd, root);
    if ("refusal" in seat.choice) return seat.choice;
    byRecord = seat.resumed;
    ({ name, own: ownSession, note } = seat.choice);
  }
  const own = entries.filter((e) => ofSeat(e, karta, name));
  if (own.length > 1) return { refusal: sw().boardAmbiguous(own.length, name, karta) };
  // Before connect: this choice's base into the record and the base file (#6706).
  if (base) noteSeatBase(keyOf(realm, karta, name), root);
  const mine = own.at(0);
  const take = ask.taking || ownSession;
  const held = holdsStanding(realm, karta, name);
  const reopening = !ask.satellite && !held && ledHere(realm, karta, name);
  const listensElsewhere = !!mine && listens(mine) && !held && !reopening;
  // Return from disk by record when fresh and not listening elsewhere (#5061, #6706, #15447).
  const fresh =
    !ask.satellite &&
    !take &&
    !reopening &&
    !held &&
    !isParked(realm, karta, name) &&
    !theirsByRecord(keyOf(realm, karta, name));
  const resumed =
    byRecord ??
    (fresh && !listensElsewhere ? await resumeFromDiskOrRefusal(realm, karta, name) : null);
  return {
    name,
    entries,
    mine,
    note,
    ownSession,
    take,
    reopening,
    listensElsewhere,
    fresh,
    resumed,
  };
}

/** Whether the call goes on to a connect of a live seat one reading says nobody listens on. */
function unproven(ask: SeatAsk, seat: ChosenSeat): boolean {
  const { realm, karta } = ask;
  if (ask.beside || seat.take || seat.reopening || seat.resumed) return false;
  if (holdsStanding(realm, karta, seat.name) || isParked(realm, karta, seat.name)) return false;
  // The return by record met the owner's 4001: the call ends by the stop word, no wait.
  if (stoppedSince(ask.stopsBefore, keyOf(realm, karta, seat.name))) return false;
  return !!seat.mine && doubted(seat.mine);
}

export async function chooseSeat(
  ask: SeatAsk,
  first: Board,
): Promise<ChosenSeat | { refusal: string }> {
  const seat = await choose(ask, first);
  if ("refusal" in seat || !unproven(ask, seat)) return seat;
  let said = "";
  const both = await secondReading(first, seat.name, async () => {
    const b = await callTool(tool("channel"), { action: "list", realm: ask.realm });
    said = short(b.text);
    const bd = readBoard(b);
    return b.isError || !bd.recognized ? null : bd;
  });
  if (!both) return { refusal: sw().boardUnread(said) };
  const hearing = boardHearing(both, ask.karta, seat.name);
  if (hearing === "unknown")
    return { refusal: sw().boardCount(both.declared ?? 0, both.entries.length) };
  // Free by both readings too: a session of this machine may have stood there during the pause —
  // its local socket and record say so before the board does.
  return choose(ask, both);
}
