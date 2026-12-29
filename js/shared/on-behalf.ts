// The human a companion seat's record speaks for comes from the sign the server sets, never
// from the body (graph @nks/nks-dev, nodes #11690, #9385; shape — #48, case №6109 [345]–[349]).
// A record's payload is its line's fields, in the socket frame and in history alike:
// fields.on_behalf_of = {person: {user_seq, handle}, seq?, name?, realm} — handle without "@",
// null without one; the account by its number (#8930); seq/name only when the person holds a role in the case's graph.
// A forward is kind said with fields.relays_word true (and by_word_of). A signature-looking
// line in the text names no one.
import { ROOM } from "../delivery/index.ts";
import { words } from "./lang.ts";
import { positiveSeq } from "./public-address.ts";
import { obj } from "./room-fields.ts";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** A person's account: "@" only before a handle (#11011), an id or other name as is. */
export function personTag(user: unknown): string {
  const u = typeof user === "string" ? user.trim().replace(/^@/, "") : "";
  if (!u) return "";
  return /^[\w.-]+$/.test(u) && !UUID.test(u) ? `@${u}` : u;
}

/** The sign of a record: the person (handle, account id, role name) and whether it forwards. */
export interface Sign {
  handle: string;
  id: string;
  name: string;
  relays: boolean;
}

const text = (v: unknown): string => (typeof v === "string" ? v.trim() : "");

/** Line fields → the sign; a person needs a non-empty string handle or a number, else no sign. */
function signIn(fields: unknown): Sign | null {
  const f = obj(fields);
  const sign = obj(f.on_behalf_of);
  const person = obj(sign.person);
  const handle = personTag(text(person.handle));
  const id = positiveSeq(person.user_seq) ? String(person.user_seq) : "";
  if (!handle && !id) return null;
  return { handle, id, name: text(sign.name), relays: f.relays_word === true };
}

/** The sign of a frame's record (its line's fields), else of the word a body record belongs to. */
export function signOf(frame: unknown): Sign | null {
  const f = obj(frame);
  const fieldsOf = (v: unknown) => obj(obj(v).line).fields;
  return signIn(fieldsOf(f)) ?? signIn(fieldsOf(f.word));
}

/** Who the person is in a line: the handle, else the role name, else "" (no handle). */
const personOf = (sign: Sign): string => sign.handle || sign.name;

/** Identity of the sign for folding: the person and whether the record forwards. */
export const signKey = (sign: Sign | null): string =>
  sign ? JSON.stringify([sign.id || sign.handle, sign.relays]) : "";

/**
 * The author of a signed record. A forward (relayed) puts the person first and the seat
 * second; any other signed record (a companion's answer for its human) keeps the seat as
 * the author, on the person's behalf.
 */
export function signedAuthor(sign: Sign, seat: string, relayed: boolean): string {
  const W = words(ROOM);
  const who = personOf(sign);
  if (!relayed) return W.onBehalf(seat || "?", who);
  const person = who ? `${who} (${W.whoHuman("")})` : W.noHandle();
  return `${person}${W.forwardedBy(seat || "?")}`;
}
