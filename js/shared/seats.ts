// The seat a case record names and whether it is mine (graph @nks/nks-dev, nodes #6574,
// #6867; case №1249 [19]): by id first (seatIs), the envelope's addressee only as a helper.
import { ASK_KINDS, byMe } from "./asks.ts";
import { type Frame } from "./channel.ts";
import { obj, type Rec, seatIs } from "./room-fields.ts";
import { wordSeats } from "./room-kinds.ts";

/**
 * Seats a record names: ask — fields.to.standing (the api writes the chosen seat there
 * for a role alone too); answer, ack, retract — fields.to; a word — its fields.to; all —
 * the envelope's addressee, a helper string that may be null.
 */
function seatsOf(f: Rec, kind: string): unknown[] {
  const to = obj(obj(obj(f.line).fields).to);
  if (kind === "said" || kind === "body") return wordSeats(f);
  return [
    kind === "ask" ? to.standing : ASK_KINDS.has(kind) || kind === "retract" ? to : null,
    f.addressee,
  ];
}

/** The named seat: mine, another's (false), none named (null); my own question is an echo. */
export function seatOf(frame: Frame, kind: string): boolean | null {
  const f = frame as Rec;
  if (kind === "ask" && byMe(f)) return false;
  return seatIs(f, ...seatsOf(f, kind));
}

const named = (v: unknown): boolean =>
  typeof v === "string" ? !!v : Object.keys(obj(v)).length > 0;

/**
 * The record carries an address of its own (#6574, case №1249): fields.to — of an ask only
 * to.standing, its role is no address (a re-ask changes the addressee only explicitly,
 * #6867) — the envelope's addressee, an invite's or withdrawal's seat or role. A reply is
 * addressed to the author of the record it answers only without one.
 */
export function namesAddress(f: Rec, kind: string): boolean {
  const fields = obj(obj(f.line).fields);
  const to = kind === "ask" ? obj(fields.to).standing : fields.to;
  if (named(to) || named(f.addressee)) return true;
  return (
    (kind === "invite" || kind === "withdraw") && (named(fields.standing) || named(fields.karta))
  );
}

/**
 * The seat's own record — written by it, or its own join (fields.standing): an echo that
 * never wakes it (graph @nks/nks-dev, node #11594).
 */
export function ownRecord(frame: Frame): boolean {
  const f = frame as Rec;
  if (byMe(f)) return true;
  return f.event_kind === "room.joined" && seatIs(f, obj(obj(f.line).fields).standing) === true;
}

/** The record names my seat explicitly. */
export const namedMine = (frame: Frame, kind: string): boolean => seatOf(frame, kind) === true;
